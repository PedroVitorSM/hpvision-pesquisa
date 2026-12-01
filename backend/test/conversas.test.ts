import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import express from 'express'

/*
 * Apagar conversa e mensagem da Íris: só o dono apaga.
 *
 * Teste de integração com Postgres de verdade (as rotas são SQL). Sem
 * `DATABASE_URL` no ambiente, é pulado. Rodar, por exemplo, num contêiner na
 * rede do compose:
 *   docker run --rm -v "$PWD/backend:/app" -w /app --network hpvision_default \
 *     -e DATABASE_URL=postgres://hpvision:hpvision@postgres:5432/hpvision \
 *     node:22-alpine npm test
 */
const comBanco = Boolean(process.env.DATABASE_URL)

let base = ''
let fechar: () => void = () => undefined
let pool: import('pg').Pool
const ids = { dono: '', outro: '', conversa: '', pergunta: '', resposta: '' }
const cookie = { dono: '', outro: '' }

before(async () => {
  if (!comBanco) return
  const db = await import('../src/db.js')
  const { exigirAutenticacao, assinarToken, COOKIE_SESSAO } = await import('../src/auth.js')
  const { assistantRoutes } = await import('../src/routes/assistant.js')
  pool = db.pool
  await db.initDatabase()

  const sufixo = Date.now()
  const criar = async (nome: string) =>
    (
      await pool.query<{ id: string }>(
        `INSERT INTO usuarios (email, nome, senha_hash, situacao)
         VALUES ($1, $2, 'x', 'ativo') RETURNING id`,
        [`${nome}-${sufixo}@teste.hpvision.test`, nome],
      )
    ).rows[0]!.id
  ids.dono = await criar('dono')
  ids.outro = await criar('outro')
  cookie.dono = `${COOKIE_SESSAO}=${assinarToken({ sub: ids.dono, email: 'dono' })}`
  cookie.outro = `${COOKIE_SESSAO}=${assinarToken({ sub: ids.outro, email: 'outro' })}`

  ids.conversa = (
    await pool.query<{ id: string }>(
      `INSERT INTO conversas (usuario_id, titulo) VALUES ($1, 'teste') RETURNING id`,
      [ids.dono],
    )
  ).rows[0]!.id
  const falas = await pool.query<{ id: string }>(
    `INSERT INTO mensagens (conversa_id, papel, conteudo, modelo)
     VALUES ($1, 'user', 'pergunta', NULL), ($1, 'assistant', 'resposta', 'iris/epidemiologico-v1')
     RETURNING id`,
    [ids.conversa],
  )
  ids.pergunta = falas.rows[0]!.id
  ids.resposta = falas.rows[1]!.id

  const app = express()
  app.use(express.json())
  app.use('/api', exigirAutenticacao, assistantRoutes)
  const servidor = app.listen(0)
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`
  fechar = () => servidor.close()
})

after(async () => {
  if (!comBanco) return
  fechar()
  await pool.query('DELETE FROM usuarios WHERE id = ANY($1)', [[ids.dono, ids.outro]])
  await pool.end()
})

const pedir = (caminho: string, quem: string, method = 'GET') =>
  fetch(`${base}${caminho}`, { method, headers: { cookie: quem } })

test('outra conta não apaga mensagem nem conversa alheia', { skip: !comBanco }, async () => {
  const msg = await pedir(`/assistente/conversas/${ids.conversa}/mensagens/${ids.pergunta}`, cookie.outro, 'DELETE')
  assert.equal(msg.status, 404)
  const conv = await pedir(`/assistente/conversas/${ids.conversa}`, cookie.outro, 'DELETE')
  assert.equal(conv.status, 404)
  const ainda = await pool.query('SELECT 1 FROM mensagens WHERE conversa_id = $1', [ids.conversa])
  assert.equal(ainda.rowCount, 2)
})

test('id que não é uuid responde 404, não 500', { skip: !comBanco }, async () => {
  const r = await pedir('/assistente/conversas/abc', cookie.dono, 'DELETE')
  assert.equal(r.status, 404)
})

test('o dono vê quem respondeu e apaga uma mensagem', { skip: !comBanco }, async () => {
  const conversa = (await (await pedir(`/assistente/conversas/${ids.conversa}`, cookie.dono)).json()) as {
    messages: { id: string; motor?: { tipo: string } }[]
  }
  /* O motor determinístico virou 'ia': desde a Nira, toda mensagem assinada por
   modelo vem como motor `{ tipo: 'ia', modelo }` (ver routes/assistant.ts). */
assert.equal(conversa.messages.find((m) => m.id === ids.resposta)?.motor?.tipo, 'ia')

  const r = await pedir(`/assistente/conversas/${ids.conversa}/mensagens/${ids.pergunta}`, cookie.dono, 'DELETE')
  assert.equal(r.status, 200)
  const restantes = await pool.query<{ id: string }>('SELECT id FROM mensagens WHERE conversa_id = $1', [ids.conversa])
  assert.deepEqual(restantes.rows.map((l) => l.id), [ids.resposta])
})

test('o dono apaga a conversa inteira e ela some da lista', { skip: !comBanco }, async () => {
  const r = await pedir(`/assistente/conversas/${ids.conversa}`, cookie.dono, 'DELETE')
  assert.equal(r.status, 200)
  const lista = (await (await pedir('/assistente/conversas', cookie.dono)).json()) as { id: string }[]
  assert.equal(lista.some((c) => c.id === ids.conversa), false)
  const mensagens = await pool.query('SELECT 1 FROM mensagens WHERE conversa_id = $1', [ids.conversa])
  assert.equal(mensagens.rowCount, 0)
})
