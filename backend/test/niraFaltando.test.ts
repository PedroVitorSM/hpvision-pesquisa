import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

/*
 * "Quais municípios têm mais pessoas faltando vacinar?" pede um ranking por
 * NÚMERO DE PESSOAS, não por percentual.
 *
 * Antes, a Nira só tinha `ranking_de_municipios`, que ordena por cobertura,
 * risco ou variação. Sem a ordem certa, o modelo usava "menor-cobertura" e
 * respondia com cidades pequenas (Rio Grande da Serra, Queluz…), onde faltam
 * poucas pessoas. A ferramenta `municipios_com_mais_faltando` lê `/api/lacuna`
 * e ordena por `faltam`.
 *
 * A API de dados é falsa aqui: o endereço é lido quando o módulo carrega,
 * então o servidor sobe ANTES do import.
 */

let servidor: Server
let pedido = ''
let iris: typeof import('../src/iris.js')

const lacuna = {
  items: [
    { municipalityId: '3543303', name: 'Rio Grande da Serra', uf: 'SP', popAlvo: 3000, vacinados: 1200, faltam: 1800, faltamMin: 1700, faltamMax: 1900, confiabilidade: 'ALTA' },
    { municipalityId: '3550308', name: 'São Paulo', uf: 'SP', popAlvo: 800000, vacinados: 500000, faltam: 300000, faltamMin: 290000, faltamMax: 310000, confiabilidade: 'ALTA' },
    { municipalityId: '3552205', name: 'Sorocaba', uf: 'SP', popAlvo: 54440, vacinados: 34140, faltam: 20300, faltamMin: 19000, faltamMax: 21500, confiabilidade: 'MEDIA' },
    { municipalityId: '3509502', name: 'Campinas', uf: 'SP', popAlvo: 90000, vacinados: 50000, faltam: 40000, faltamMin: 38000, faltamMax: 42000, confiabilidade: 'ALTA' },
    { municipalityId: '3518800', name: 'Guarulhos', uf: 'SP', popAlvo: 100000, vacinados: 0, faltam: null, faltamMin: 0, faltamMax: 0, confiabilidade: 'INDETERMINADA' },
  ],
  summary: { faltam: 362100, municipiosComNumero: 4, municipiosIndeterminados: 1, anoReferencia: 2025 },
  source: 'teste',
}

before(async () => {
  servidor = createServer((req, res) => {
    pedido = req.url ?? ''
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(req.url?.startsWith('/api/lacuna') ? lacuna : {}))
  })
  servidor.listen(0)
  await new Promise((resolve) => servidor.once('listening', resolve))
  process.env.API_DADOS_URL = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  iris = await import('../src/iris.js')
})

after(() => servidor.close())

const recorte = { periodo: '2025-2025', uf: 'SP', faixaEtaria: 'todas', sexo: 'todos', dose: 'todas' }

test('a Nira tem uma ferramenta para "mais pessoas faltando vacinar"', () => {
  assert.ok(iris.FERRAMENTAS_DA_IRIS.some((f) => f.name === 'municipios_com_mais_faltando'))
})

test('ordena por pessoas faltando, do maior para o menor, e deixa fora os indeterminados', async () => {
  const texto = await iris.executorDaIris(recorte)('municipios_com_mais_faltando', { quantidade: 3 })
  const { dados } = JSON.parse(texto)

  assert.match(pedido, /^\/api\/lacuna\?/)
  assert.match(pedido, /uf=SP/)
  assert.deepEqual(
    dados.municipios.map((m: { nome: string }) => m.nome),
    ['São Paulo', 'Campinas', 'Sorocaba'],
  )
  assert.equal(dados.municipios[0].faltam, 300000)
  assert.equal(dados.municipios[0].codigo_ibge, '3550308')
  assert.equal(dados.indeterminados, 1)
  assert.equal(dados.resumo.faltam, 362100)
})
