import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import express from 'express'

/*
 * A Nira só se anuncia disponível quando há motor para responder.
 *
 * Antes, `/assistente/disponivel` respondia `true` fixo: sem NVIDIA_API_KEY o
 * site mostrava a Nira, a pessoa perguntava e recebia 503. Agora a rota usa a
 * mesma regra de `/assistente/perguntar` (`motorConfigurado()`).
 *
 * A lista de motores é lida quando o módulo carrega, então a chave precisa
 * sumir do ambiente ANTES do import.
 *
 * A rota exige conta ativa no Postgres: sem `DATABASE_URL`, o teste é pulado
 * (como em `conversas.test.ts`).
 */
delete process.env.NVIDIA_API_KEY
const comBanco = Boolean(process.env.DATABASE_URL)

let base = ''
let cookie = ''
let fechar: () => void = () => undefined
let pool: import('pg').Pool
let usuarioId = ''

before(async () => {
  if (!comBanco) return
  const db = await import('../src/db.js')
  const { exigirAutenticacao, assinarToken, COOKIE_SESSAO } = await import('../src/auth.js')
  const { assistantRoutes } = await import('../src/routes/assistant.js')
  pool = db.pool
  await db.initDatabase()

  usuarioId = (
    await pool.query<{ id: string }>(
      `INSERT INTO usuarios (email, nome, senha_hash, situacao)
       VALUES ($1, 'nira', 'x', 'ativo') RETURNING id`,
      [`nira-${Date.now()}@teste.hpvision.test`],
    )
  ).rows[0]!.id
  cookie = `${COOKIE_SESSAO}=${assinarToken({ sub: usuarioId, email: 'nira' })}`

  const app = express()
  app.use(express.json())
  app.use('/api', exigirAutenticacao, assistantRoutes)
  const servidor = app.listen(0)
  await new Promise((resolve) => servidor.once('listening', resolve))
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  fechar = () => servidor.close()
})

after(async () => {
  if (!comBanco) return
  fechar()
  await pool.query('DELETE FROM usuarios WHERE id = $1', [usuarioId])
  await pool.end()
})

test('sem chave da NVIDIA, a Nira se diz indisponível', { skip: !comBanco }, async () => {
  const resposta = await fetch(`${base}/api/assistente/disponivel`, { headers: { cookie } })
  assert.equal(resposta.status, 200)
  assert.deepEqual(await resposta.json(), { disponivel: false })
})
