/**
 * O repasse à API de dados guarda GET repetido — e o limite da API continua
 * barrando quem pede coisa nova sem parar.
 *
 * A API de verdade é trocada por uma que imita o limite dela (120 pedidos por
 * janela): conta tudo o que chega e recusa com 429 o que passar disso.
 */
import assert from 'node:assert/strict'
import { after, beforeEach, it } from 'node:test'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import express from 'express'

const LIMITE_DA_API = 120
let pedidosNaApi = 0
const api = createServer((request, response) => {
  pedidosNaApi += 1
  const recusado = pedidosNaApi > LIMITE_DA_API
  response.writeHead(recusado ? 429 : 200, { 'content-type': 'application/json' })
  response.end(JSON.stringify(recusado ? { codigo: 'LIMITE_DE_REQUISICOES' } : { url: request.url }))
})
await new Promise<void>((pronto) => api.listen(0, '127.0.0.1', pronto))

// `config.ts` lê o endereço ao ser importado.
process.env.API_DADOS_URL = `http://127.0.0.1:${(api.address() as AddressInfo).port}`
const { encaminharParaApiDeDados } = await import('../src/apiDeDados.js')

const app = express()
app.use('/api', encaminharParaApiDeDados)
const backend = app.listen(0, '127.0.0.1')
await new Promise((pronto) => backend.once('listening', pronto))
const base = `http://127.0.0.1:${(backend.address() as AddressInfo).port}`

after(() => {
  backend.close()
  api.close()
})
beforeEach(() => {
  pedidosNaApi = 0
})

const statusDe = async (caminho: string) => (await fetch(base + caminho)).status

/* Os 19 pedidos que uma carga do painel faz (medidos no navegador, conta
   administradora): 4 do Dashboard e 15 da pré-carga de `warmup.ts`. */
const F = 'periodo=2025-2025&uf=todos&faixaEtaria=todas&sexo=todos&dose=todas'
const CARGA_DO_PAINEL = [
  '/api/municipios/busca?campos=lista&uf=todos',
  `/api/dashboard?${F}`,
  `/api/mapa?${F}&indicador=cobertura-atual`,
  `/api/lacuna?${F}`,
  `/api/municipios?${F}&ordem=menor-cobertura&pagina=1&tamanho=20`,
  `/api/predicoes?${F}&horizonte=3`,
  `/api/cobertura?${F}`,
  '/api/cenarios',
  '/api/campanhas',
  '/api/anomalias',
  `/api/risco?${F}`,
  '/api/dados/qualidade',
  '/api/modelos/ativo',
  `/api/coortes?${F}`,
  `/api/doses?${F}`,
  '/api/dados/fontes',
  '/api/modelos/experimentos',
  '/api/relatorios',
  '/api/unidades',
]

it('dez recargas do painel num minuto chegam à API como uma só', async () => {
  const status: number[] = []
  for (let recarga = 0; recarga < 10; recarga++) {
    // Os pedidos de uma carga saem juntos, como no navegador.
    status.push(...(await Promise.all(CARGA_DO_PAINEL.map(statusDe))))
  }

  assert.equal(status.length, 190)
  assert.deepEqual([...new Set(status)], [200])
  assert.equal(pedidosNaApi, CARGA_DO_PAINEL.length)
})

it('pedido sempre novo continua barrado pelo limite da API', async () => {
  const status: number[] = []
  for (let i = 0; i < LIMITE_DA_API + 10; i++) {
    status.push(await statusDe(`/api/municipios?pagina=${i}`))
  }

  assert.equal(status.filter((s) => s === 200).length, LIMITE_DA_API)
  assert.equal(status.filter((s) => s === 429).length, 10)
})

it('um 429 não fica guardado: passada a janela, a mesma URL volta a responder', async () => {
  pedidosNaApi = LIMITE_DA_API
  assert.equal(await statusDe('/api/cenarios?depois-do-limite'), 429)

  pedidosNaApi = 0 // a janela da API virou
  assert.equal(await statusDe('/api/cenarios?depois-do-limite'), 200)
})

it('resposta grande sai em gzip para quem aceita, e igual sem compressão para quem não aceita', async () => {
  const caminho = `/api/grande?x=${'a'.repeat(2000)}`
  const { request } = await import('node:http')
  const pedir = (comGzip: boolean) =>
    new Promise<{ encoding: string | undefined; corpo: Buffer }>((pronto, falha) => {
      const req = request(`${base}${caminho}`, { headers: comGzip ? { 'accept-encoding': 'gzip' } : {} }, (res) => {
        const partes: Buffer[] = []
        res.on('data', (p) => partes.push(p))
        res.on('end', () => pronto({ encoding: res.headers['content-encoding'], corpo: Buffer.concat(partes) }))
      })
      req.on('error', falha)
      req.end()
    })
  const { gunzipSync } = await import('node:zlib')
  const comprimida = await pedir(true)
  const crua = await pedir(false)
  assert.equal(comprimida.encoding, 'gzip')
  assert.equal(crua.encoding, undefined)
  assert.equal(gunzipSync(comprimida.corpo).toString(), crua.corpo.toString())
  assert.ok(comprimida.corpo.length < crua.corpo.length)
})
