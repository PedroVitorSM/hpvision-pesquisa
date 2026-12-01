import assert from 'node:assert/strict'
import { test } from 'node:test'

import jwt from 'jsonwebtoken'

import { JWT_SECRET } from '../src/config.js'
import { tokenDeServico } from '../src/apiDeDados.js'

test('o token de serviço vale 60 segundos, leva o usuário e é assinado com a chave da API', () => {
  const pedido = { conta: { id: '00000000-0000-4000-8000-000000000001' } } as never
  const token = tokenDeServico(pedido)
  const lido = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload
  assert.equal(lido.sub, '00000000-0000-4000-8000-000000000001')
  assert.equal((lido.exp ?? 0) - (lido.iat ?? 0), 60)
})
