import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

import express from 'express'

import { assinarToken } from '../src/auth.js'
import { limitar } from '../src/limite.js'
import { limparQuestionario } from '../src/usuarios.js'

/*
 * O teto por sessão conta cada sessão por si (o IP pode ser de um proxy que
 * muita gente divide), e o anônimo cai no IP. O questionário do cadastro guarda
 * só o necessário.
 */
const sessaoA = `hpv_sessao=${assinarToken({ sub: 'a', email: 'a@x.test' })}`
const sessaoB = `hpv_sessao=${assinarToken({ sub: 'b', email: 'b@x.test' })}`
let base = ''
let fechar: () => void = () => undefined

before(async () => {
  const app = express()
  app.use(limitar('teste-por-sessao', 3, 60_000, { porSessao: true }))
  app.get('/ping', (_request, response) => {
    response.json({ ok: true })
  })
  const servidor = app.listen(0)
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  fechar = () => servidor.close()
})

after(() => fechar())

const status = async (cookie?: string) =>
  (await fetch(`${base}/ping`, { headers: cookie ? { cookie } : {} })).status

test('cada sessão tem a sua conta: uma passa do teto, a outra segue livre', async () => {
  for (let i = 0; i < 3; i++) assert.equal(await status(sessaoA), 200)
  assert.equal(await status(sessaoA), 429)
  assert.equal(await status(sessaoB), 200)
})

test('a resposta barrada diz quanto esperar', async () => {
  const resposta = await fetch(`${base}/ping`, { headers: { cookie: sessaoA } })
  assert.equal(resposta.status, 429)
  assert.ok(Number(resposta.headers.get('retry-after')) > 0)
})

test('o questionário descarta o que não é resposta simples', () => {
  const limpo = limparQuestionario({
    uso: 'vigilância',
    anos: 3,
    ativo: true,
    areas: ['saúde', 'dados', 7],
    objeto: { escondido: 'x' },
    'chave inválida!': 'y',
  })
  assert.deepEqual(limpo, { uso: 'vigilância', anos: 3, ativo: true, areas: ['saúde', 'dados'] })
  assert.equal(limparQuestionario('texto'), null)
  assert.equal(limparQuestionario({}), null)
})
