import assert from 'node:assert/strict'
import { test } from 'node:test'

import { assinarPendenciaGoogle, assinarToken, lerPendenciaGoogle } from '../src/auth.js'

const dados = {
  sub: '00000000-0000-0000-0000-000000000001',
  email: 'a@b.test',
  dispositivo: 'navegador-teste-0001',
}

test('a pendência do Google volta com o usuário e o dispositivo', () => {
  const lida = lerPendenciaGoogle(assinarPendenciaGoogle(dados))
  assert.deepEqual(lida, dados)
})

test('um token de sessão comum não serve como pendência do Google', () => {
  const sessao = assinarToken({ sub: dados.sub, email: dados.email })
  assert.equal(lerPendenciaGoogle(sessao), null)
})

test('pendência ausente ou inventada não vale', () => {
  assert.equal(lerPendenciaGoogle(undefined), null)
  assert.equal(lerPendenciaGoogle('isto.nao.e.jwt'), null)
})
