import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

import express from 'express'

/*
 * A logo mora no Postgres (tabela `arquivos`, decisão 016): na Vercel o disco
 * da função some. O teste grava, serve por `/uploads/:arquivo` e apaga.
 * Sem `DATABASE_URL`, é pulado.
 */
const comBanco = Boolean(process.env.DATABASE_URL)

let base = ''
let fechar: () => void = () => undefined
let pool: import('pg').Pool
let arquivos: typeof import('../src/arquivos.js')

/* PNG de 1×1 pixel. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

before(async () => {
  if (!comBanco) return
  const db = await import('../src/db.js')
  pool = db.pool
  await db.initDatabase()
  arquivos = await import('../src/arquivos.js')
  const { uploadsRoutes } = await import('../src/routes/uploads.js')
  const app = express()
  app.use(uploadsRoutes)
  const servidor = app.listen(0)
  await new Promise((resolve) => servidor.once('listening', resolve))
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  fechar = () => servidor.close()
})

after(async () => {
  if (!comBanco) return
  fechar()
  await pool.end()
})

test('a logo é gravada no banco, servida com o tipo certo e apagada', { skip: !comBanco }, async () => {
  const nome = await arquivos.gravarDataUri(`data:image/png;base64,${PNG}`)
  assert.match(nome, /^[0-9a-f-]{36}\.png$/)

  const resposta = await fetch(`${base}/uploads/${nome}`)
  assert.equal(resposta.status, 200)
  assert.equal(resposta.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await resposta.arrayBuffer()), Buffer.from(PNG, 'base64'))

  await arquivos.apagar(nome)
  assert.equal((await fetch(`${base}/uploads/${nome}`)).status, 404)
})

test('nome fora do formato nem chega ao banco', { skip: !comBanco }, async () => {
  assert.equal((await fetch(`${base}/uploads/..%2F..%2Fetc%2Fpasswd`)).status, 404)
  assert.equal((await fetch(`${base}/uploads/x.html`)).status, 404)
})

test('tipo fora da lista é recusado', { skip: !comBanco }, async () => {
  await assert.rejects(arquivos.gravarDataUri('data:text/html;base64,PGgxPm9pPC9oMT4='), arquivos.ArquivoInvalido)
})
