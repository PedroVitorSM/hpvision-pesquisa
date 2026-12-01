import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COOKIE_SESSAO, assinarToken, temSessaoValida } from '../src/auth.js'

const pedido = (cookie?: string) =>
  ({ headers: cookie ? { cookie } : {} }) as unknown as Parameters<typeof temSessaoValida>[0]

test('página inicial: sem cookie não há sessão', () => {
  assert.equal(temSessaoValida(pedido()), false)
})

test('página inicial: cookie com token válido conta como sessão', () => {
  const token = assinarToken({ sub: '00000000-0000-0000-0000-000000000001', email: 'a@b.test' })
  assert.equal(temSessaoValida(pedido(`${COOKIE_SESSAO}=${encodeURIComponent(token)}`)), true)
})

test('página inicial: token adulterado não conta como sessão', () => {
  const token = assinarToken({ sub: '00000000-0000-0000-0000-000000000001', email: 'a@b.test' })
  assert.equal(temSessaoValida(pedido(`${COOKIE_SESSAO}=${token}x`)), false)
})
