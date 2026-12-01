import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

/*
 * A API de dados mora no plano grátis do Render: depois de 15 minutos sem uso ela
 * "dorme" e leva até ~2 minutos para voltar. A Nira espera só 8 s por consulta;
 * quando a base não responde, ela precisa dizer ao usuário que a base está
 * acordando e quando perguntar de novo, e não só "a base não respondeu".
 *
 * A API falsa aqui responde 503 a tudo, como uma base fora do ar. O endereço é
 * lido quando o módulo carrega, então o servidor sobe ANTES do import.
 */

let servidor: Server
let iris: typeof import('../src/iris.js')

before(async () => {
  servidor = createServer((_req, res) => {
    res.statusCode = 503
    res.end('acordando')
  })
  servidor.listen(0)
  await new Promise((resolve) => servidor.once('listening', resolve))
  process.env.API_DADOS_URL = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  iris = await import('../src/iris.js')
})

after(() => servidor.close())

const recorte = { periodo: '2025-2025', uf: 'SP', faixaEtaria: 'todas', sexo: 'todos', dose: 'todas' }

test('base sem resposta: a Nira avisa que ela está acordando e pede para perguntar de novo em até 2 minutos', async () => {
  const texto = await iris.executorDaIris(recorte)('panorama', {})

  assert.match(texto, /acordando/i)
  assert.match(texto, /2 minutos/)
  assert.match(texto, /pergunt\w* de novo/i)
})
