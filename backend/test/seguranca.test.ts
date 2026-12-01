import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import express from 'express'

/*
 * Rotas que alteram dado exigem sessão; trocar a senha tem freio de tentativas.
 * Integração com Postgres real; sem `DATABASE_URL`, pulado (ver conversas.test.ts).
 */
const comBanco = Boolean(process.env.DATABASE_URL)
let base = ''
let fechar: () => void = () => undefined
let pool: import('pg').Pool
let idConta = ''
let cookie = ''

before(async () => {
  if (!comBanco) return
  const db = await import('../src/db.js')
  const { exigirAutenticacao, assinarToken, COOKIE_SESSAO } = await import('../src/auth.js')
  const { meRoutes } = await import('../src/routes/me.js')
  const { alertasRoutes } = await import('../src/routes/alertas.js')
  const { assistantRoutes } = await import('../src/routes/assistant.js')
  const { adminRoutes } = await import('../src/routes/admin.js')
  pool = db.pool
  await db.initDatabase()
  idConta = (
    await pool.query<{ id: string }>(
      `INSERT INTO usuarios (email, nome, senha_hash, situacao, papel)
       VALUES ($1, 'seg', '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv', 'ativo', 'visualizador') RETURNING id`,
      [`seg-${Date.now()}@teste.hpvision.test`],
    )
  ).rows[0]!.id
  cookie = `${COOKIE_SESSAO}=${assinarToken({ sub: idConta, email: 'seg' })}`

  const app = express()
  app.use(express.json())
  app.use('/api', exigirAutenticacao, meRoutes)
  app.use('/api', exigirAutenticacao, alertasRoutes)
  app.use('/api', exigirAutenticacao, assistantRoutes)
  app.use('/api', adminRoutes)
  const servidor = app.listen(0)
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`
  fechar = () => servidor.close()
})

after(async () => {
  if (!comBanco) return
  fechar()
  await pool.query('DELETE FROM usuarios WHERE id = $1', [idConta])
  await pool.end()
})

const pedir = (metodo: string, caminho: string, comSessao: boolean, corpo?: unknown) =>
  fetch(`${base}${caminho}`, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(comSessao ? { cookie } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })

test('sem sessão, rotas que alteram dado respondem 401', { skip: !comBanco }, async () => {
  const rotas: [string, string][] = [
    ['PATCH', '/me'],
    ['POST', '/me/senha'],
    ['PUT', '/me/preferencias'],
    ['POST', '/alertas/lidos'],
    ['DELETE', '/assistente/conversas/00000000-0000-0000-0000-000000000000'],
    ['POST', '/assistente/perguntar'],
    ['DELETE', '/admin/usuarios/00000000-0000-0000-0000-000000000000'],
  ]
  for (const [metodo, caminho] of rotas) {
    const r = await pedir(metodo, caminho, false, {})
    assert.equal(r.status, 401, `${metodo} ${caminho}`)
  }
})

test('conta comum não entra na administração', { skip: !comBanco }, async () => {
  const r = await pedir('GET', '/admin/usuarios', true)
  assert.equal(r.status, 403)
})

test('trocar a senha: depois de 10 tentativas erradas, 429', { skip: !comBanco }, async () => {
  const status: number[] = []
  for (let i = 0; i < 11; i++) {
    status.push((await pedir('POST', '/me/senha', true, { senhaAtual: 'errada', senhaNova: 'qualquer-coisa-1' })).status)
  }
  assert.deepEqual(status.slice(0, 10), Array(10).fill(400))
  assert.equal(status[10], 429)
})
