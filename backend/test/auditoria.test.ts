import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'

import express from 'express'
import jwt from 'jsonwebtoken'

import { assinarPendenciaGoogle, assinarToken, tokenDeSessao } from '../src/auth.js'
import { JWT_SECRET } from '../src/config.js'
import { dataIsoValida } from '../src/datas.js'
import { limitar } from '../src/limite.js'
import { somenteLeituraParaVisualizador } from '../src/usuarios.js'

/* Regressões da auditoria de 08/11/2026: cada teste reproduz um defeito achado. */

test('token de pendência do Google não vale como sessão', () => {
  const pendente = jwt.verify(assinarPendenciaGoogle({ sub: 'u', email: 'a@b.c', dispositivo: 'd' }), JWT_SECRET)
  assert.equal(tokenDeSessao(pendente), null)
  assert.notEqual(tokenDeSessao(jwt.verify(assinarToken({ sub: 'u', email: 'a@b.c' }), JWT_SECRET)), null)
  // tokens emitidos antes da regra (sem `tipo`) continuam valendo; tipo desconhecido não
  assert.notEqual(tokenDeSessao({ sub: 'u', email: 'a@b.c' }), null)
  assert.equal(tokenDeSessao({ sub: 'u', email: 'a@b.c', tipo: 'qualquer' }), null)
})

test('datas que não existem são recusadas', () => {
  assert.ok(dataIsoValida('2026-02-28'))
  assert.ok(!dataIsoValida('2026-02-31'))
  assert.ok(!dataIsoValida('2026-13-01'))
  assert.ok(!dataIsoValida('26-02-01'))
  assert.ok(!dataIsoValida(20260201))
})

test('visualizador só lê: escrita dá 403, leitura passa; demais papéis escrevem', () => {
  const rodar = (papel: string, method: string) => {
    let status = 0
    let seguiu = false
    const req = { method, conta: { papel } } as never
    const res = { status(c: number) { status = c; return this }, json() { return this } } as never
    somenteLeituraParaVisualizador(req, res, () => { seguiu = true })
    return { status, seguiu }
  }
  assert.deepEqual(rodar('visualizador', 'GET'), { status: 0, seguiu: true })
  assert.deepEqual(rodar('visualizador', 'PUT'), { status: 403, seguiu: false })
  assert.deepEqual(rodar('visualizador', 'DELETE'), { status: 403, seguiu: false })
  assert.equal(rodar('analista', 'POST').seguiu, true)
  assert.equal(rodar('administrador', 'PATCH').seguiu, true)
  assert.equal(rodar('pesquisador', 'PUT').seguiu, true)
})

async function servir(...mw: express.RequestHandler[]) {
  const app = express()
  for (const m of mw) app.use(m)
  app.get('/x', (_q, r) => void r.json({ ok: true }))
  const s = app.listen(0)
  return { base: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, fechar: () => s.close() }
}

test('cookies forjados em massa não zeram o contador de outro limitador (login)', async () => {
  const login = await servir(limitar('t-login', 3, 60_000))
  const geral = await servir(limitar('t-geral', 100_000, 60_000, { porSessao: true }))
  try {
    for (let i = 0; i < 3; i++) await fetch(`${login.base}/x`)
    assert.equal((await fetch(`${login.base}/x`)).status, 429)
    // inunda o limitador "geral" com cookies falsos: antes, isto expulsava o contador do login
    for (let i = 0; i < 1500; i++) await fetch(`${geral.base}/x`, { headers: { cookie: `hpv_sessao=falso-${i}` } })
    assert.equal((await fetch(`${login.base}/x`)).status, 429)
  } finally {
    login.fechar(); geral.fechar()
  }
})

test('cookie forjado cai no limite por IP (todos os falsos dividem a mesma conta)', async () => {
  const s = await servir(limitar('t-forjado', 5, 60_000, { porSessao: true }))
  try {
    const codigos: number[] = []
    for (let i = 0; i < 8; i++) codigos.push((await fetch(`${s.base}/x`, { headers: { cookie: `hpv_sessao=falso-${i}` } })).status)
    assert.equal(codigos.filter((c) => c === 429).length, 3)
  } finally {
    s.fechar()
  }
})
