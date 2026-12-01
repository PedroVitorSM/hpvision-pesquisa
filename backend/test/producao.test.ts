import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

import bcrypt from 'bcryptjs'
import express from 'express'

/*
 * Em PRODUÇÃO, e-mail @hpvision.test ou a falta de chave de e-mail não dispensam a verificação (auditoria 08/11/2026).
 * Este arquivo roda sozinho num processo próprio: NODE_ENV é lido na importação.
 */
const comBanco = Boolean(process.env.DATABASE_URL)
process.env.NODE_ENV = 'production'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres-xyz'
process.env.RESEND_API_KEY = ''
let base = ''
let fechar: () => void = () => undefined
let pool: import('pg').Pool

before(async () => {
  if (!comBanco) return
  const db = await import('../src/db.js')
  const { authRoutes } = await import('../src/routes/auth.js')
  pool = db.pool
  await db.initDatabase()
  const app = express()
  app.use(express.json())
  app.use('/api', authRoutes)
  const servidor = app.listen(0)
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  fechar = () => servidor.close()
})
after(async () => {
  fechar()
  if (comBanco) { await pool.query("DELETE FROM usuarios WHERE email LIKE '%@hpvision.test' AND nome = 'Conta de Teste Produção'"); await pool.end() }
})

test('produção: conta @hpvision.test pendente NÃO é auto-ativada e aparelho novo exige código', { skip: !comBanco }, async () => {
  const email = `prod-${Date.now()}@hpvision.test`
  await pool.query("INSERT INTO usuarios (email, nome, senha_hash, situacao, papel) VALUES ($1, 'Conta de Teste Produção', $2, 'pendente', 'analista')", [email, await bcrypt.hash('senha-de-teste-123', 4)])
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-dispositivo': 'aparelho-novo-0001' }, body: JSON.stringify({ email, password: 'senha-de-teste-123' }) })
  assert.equal(r.status, 403)
  assert.equal(((await r.json()) as { code: string }).code, 'email-nao-verificado')
  const ativo = (await pool.query<{ situacao: string }>('SELECT situacao FROM usuarios WHERE email = $1', [email])).rows[0]!.situacao
  assert.equal(ativo, 'pendente', 'não pode ter sido auto-ativada')
})

test('produção: conta @hpvision.test já verificada, em aparelho novo, pede o código do dispositivo', { skip: !comBanco }, async () => {
  const email = `prod2-${Date.now()}@hpvision.test`
  await pool.query("INSERT INTO usuarios (email, nome, senha_hash, situacao, papel, email_verificado_em) VALUES ($1, 'Conta de Teste Produção', $2, 'ativo', 'analista', now())", [email, await bcrypt.hash('senha-de-teste-123', 4)])
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-dispositivo': 'aparelho-novo-0002' }, body: JSON.stringify({ email, password: 'senha-de-teste-123' }) })
  assert.equal(r.status, 403)
  assert.equal(((await r.json()) as { code: string }).code, 'dispositivo-nao-verificado')
})
