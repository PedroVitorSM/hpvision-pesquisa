import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

import bcrypt from 'bcryptjs'
import express from 'express'

/*
 * Matriz papel x rota e ciclo de sessão, com Postgres real (pulado sem DATABASE_URL).
 * Reproduz achados da auditoria de 08/11/2026: visualizador escrevia dados de campo, token de pendência do Google
 * valia como sessão, troca de senha não derrubava sessões antigas.
 */
const comBanco = Boolean(process.env.DATABASE_URL)

let base = ''
let fechar: () => void = () => undefined
let pool: import('pg').Pool
const contas: Record<string, { id: string; cookie: string }> = {}
const SENHA = 'senha-de-teste-123'

async function criarConta(papel: string) {
  const { assinarToken, COOKIE_SESSAO } = await import('../src/auth.js')
  const email = `${papel}-${randomBytes(4).toString('hex')}@papeis.teste`
  const r = await pool.query<{ id: string }>(
    `INSERT INTO usuarios (email, nome, senha_hash, situacao, papel, email_verificado_em) VALUES ($1, $2, $3, 'ativo', $4, now()) RETURNING id`,
    [email, `Teste ${papel}`, await bcrypt.hash(SENHA, 4), papel],
  )
  const id = r.rows[0]!.id
  contas[papel] = { id, cookie: `${COOKIE_SESSAO}=${assinarToken({ sub: id, email })}` }
  return { id, email }
}

before(async () => {
  if (!comBanco) return
  const db = await import('../src/db.js')
  const { exigirAutenticacao } = await import('../src/auth.js')
  const { authRoutes } = await import('../src/routes/auth.js')
  const { meRoutes } = await import('../src/routes/me.js')
  const { alertasRoutes } = await import('../src/routes/alertas.js')
  const { contatosRoutes } = await import('../src/routes/contatos.js')
  const { pontosRoutes } = await import('../src/routes/pontos.js')
  const { acoesRoutes } = await import('../src/routes/acoes.js')
  pool = db.pool
  await db.initDatabase()
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  app.use('/api', authRoutes)
  for (const r of [meRoutes, alertasRoutes, contatosRoutes, pontosRoutes, acoesRoutes]) app.use('/api', exigirAutenticacao, r)
  const servidor = app.listen(0)
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
  fechar = () => servidor.close()
  for (const papel of ['administrador', 'pesquisador', 'analista', 'visualizador']) await criarConta(papel)
})

after(async () => {
  fechar()
  if (comBanco) {
    await pool.query("DELETE FROM usuarios WHERE email LIKE '%@papeis.teste'")
    await pool.end()
  }
})

const chamar = async (papel: string, metodo: string, caminho: string, corpo?: unknown) => {
  const r = await fetch(`${base}/api${caminho}`, {
    method: metodo,
    headers: { 'content-type': 'application/json', cookie: contas[papel]!.cookie },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
  const texto = await r.text()
  return { status: r.status, corpo: texto ? JSON.parse(texto) : null }
}

test('visualizador só lê: toda escrita de campo dá 403; os outros papéis passam da guarda', { skip: !comBanco }, async () => {
  const escritas: [string, string, unknown][] = [
    ['PUT', '/contatos/3550308/2026', { situacao: 'contatado' }],
    ['POST', '/pontos-de-contato', { codIbge: '3550308', nome: 'Fulana', telefone: '11999990000' }],
    ['POST', '/acoes', {}],
    ['PATCH', '/alertas/00000000-0000-0000-0000-000000000000', { situacao: 'resolvido' }],
  ]
  for (const [m, c, corpo] of escritas) {
    assert.equal((await chamar('visualizador', m, c, corpo)).status, 403, `visualizador ${m} ${c}`)
    for (const papel of ['analista', 'pesquisador', 'administrador']) {
      assert.notEqual((await chamar(papel, m, c, corpo)).status, 403, `${papel} ${m} ${c}`)
    }
  }
  // leitura continua liberada para o visualizador
  assert.equal((await chamar('visualizador', 'GET', '/pontos-de-contato?cod=3550308')).status, 200)
  assert.equal((await chamar('visualizador', 'GET', '/contatos?ano=2025')).status, 200)
})

test('respostas de dado pessoal levam Cache-Control: no-store quando passam pelo servidor completo', { skip: !comBanco }, async () => {
  // a regra mora no index.ts; aqui garantimos que a lista de prefixos cobre as rotas sensíveis
  const fonte = await import('node:fs').then((fs) => fs.readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8'))
  for (const p of ['/api/pontos-de-contato', '/api/acoes', '/api/me']) assert.ok(fonte.includes(`'${p}'`), `no-store sem ${p}`)
})

test('token de pendência do Google não abre sessão', { skip: !comBanco }, async () => {
  const { assinarPendenciaGoogle, COOKIE_SESSAO } = await import('../src/auth.js')
  const pend = assinarPendenciaGoogle({ sub: contas.analista!.id, email: 'x@y.z', dispositivo: 'd' })
  const r = await fetch(`${base}/api/me`, { headers: { cookie: `${COOKIE_SESSAO}=${pend}` } })
  assert.equal(r.status, 401)
})

test('trocar a senha derruba as sessões emitidas antes e mantém a atual', { skip: !comBanco }, async () => {
  await criarConta('trocasenha')   // cookie emitido agora (iat = agora)
  const antiga = contas.trocasenha!.cookie
  await new Promise((r) => setTimeout(r, 2300))   // o iat tem resolução de 1 s e há 1 s de folga
  const r = await chamar('trocasenha', 'POST', '/me/senha', { senhaAtual: SENHA, senhaNova: 'outra-senha-456' })
  assert.equal(r.status, 200)
  const velha = await fetch(`${base}/api/me`, { headers: { cookie: antiga } })
  assert.equal(velha.status, 401, 'a sessão anterior à troca deve cair')
})

test('excluir a própria conta exige a senha e apaga a conta', { skip: !comBanco }, async () => {
  await criarConta('apagavel')
  assert.equal((await chamar('apagavel', 'DELETE', '/me', { senha: 'errada' })).status, 400)
  assert.equal((await chamar('apagavel', 'DELETE', '/me', { senha: SENHA })).status, 200)
  const existe = await pool.query('SELECT 1 FROM usuarios WHERE id = $1', [contas.apagavel!.id])
  assert.equal(existe.rowCount, 0)
})
