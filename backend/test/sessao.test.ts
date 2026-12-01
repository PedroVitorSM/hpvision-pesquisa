import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COOKIE_SESSAO, assinarToken, exigirAutenticacao } from '../src/auth.js'

/* Resposta mínima: só o que o middleware usa. */
function respostaFalsa() {
  return {
    statusCode: 200,
    body: null as unknown,
    status(codigo: number) {
      this.statusCode = codigo
      return this
    },
    json(corpo: unknown) {
      this.body = corpo
      return this
    },
  }
}

function pedido(cabecalhos: Record<string, string>) {
  return { headers: cabecalhos } as unknown as Parameters<typeof exigirAutenticacao>[0]
}

test('sem cookie de sessão, responde 401 e não chama o próximo passo', () => {
  const resposta = respostaFalsa()
  let chamou = false
  exigirAutenticacao(pedido({}), resposta as never, () => {
    chamou = true
  })
  assert.equal(chamou, false)
  assert.equal(resposta.statusCode, 401)
  assert.deepEqual(resposta.body, { message: 'Sessão ausente.', code: 'nao-autenticado' })
})

test('Authorization Bearer sozinho não autentica mais', () => {
  const token = assinarToken({ sub: '00000000-0000-0000-0000-000000000001', email: 'a@b.test' })
  const resposta = respostaFalsa()
  let chamou = false
  exigirAutenticacao(pedido({ authorization: `Bearer ${token}` }), resposta as never, () => {
    chamou = true
  })
  assert.equal(chamou, false)
  assert.equal(resposta.statusCode, 401)
})

test('cookie de sessão válido autentica e preenche o usuário', () => {
  const token = assinarToken({ sub: '00000000-0000-0000-0000-000000000001', email: 'a@b.test' })
  const requisicao = pedido({ cookie: `outro=1; ${COOKIE_SESSAO}=${token}` })
  const resposta = respostaFalsa()
  let chamou = false
  exigirAutenticacao(requisicao, resposta as never, () => {
    chamou = true
  })
  assert.equal(chamou, true)
  assert.equal((requisicao as unknown as { usuario: { email: string } }).usuario.email, 'a@b.test')
})

test('cookie com token adulterado responde sessão expirada ou inválida', () => {
  const resposta = respostaFalsa()
  exigirAutenticacao(pedido({ cookie: `${COOKIE_SESSAO}=isto.nao.e.jwt` }), resposta as never, () => {})
  assert.equal(resposta.statusCode, 401)
  assert.equal((resposta.body as { code: string }).code, 'sessao-expirada')
})
