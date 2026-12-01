import assert from 'node:assert/strict'
import { test } from 'node:test'

import { motivoInvalidoDeContato } from '../src/routes/contatos.js'

test('um contato válido passa, com ou sem observação', () => {
  assert.equal(motivoInvalidoDeContato('3550308', 2025, 'contatado', null), null)
  assert.equal(motivoInvalidoDeContato('3550308', 2025, 'em_acao', 'Equipe foi a campo'), null)
})

test('situação fora da lista é recusada', () => {
  assert.notEqual(motivoInvalidoDeContato('3550308', 2025, 'qualquer', null), null)
})

test('código e ano são conferidos', () => {
  assert.notEqual(motivoInvalidoDeContato('355030', 2025, 'contatado', null), null)
  // 2026 passou a valer (a base já tem o ano); o teto é o ano corrente
  assert.equal(motivoInvalidoDeContato('3550308', 2026, 'contatado', null), null)
  assert.notEqual(motivoInvalidoDeContato('3550308', 2100, 'contatado', null), null)
})

test('observação longa demais é recusada', () => {
  assert.notEqual(motivoInvalidoDeContato('3550308', 2025, 'contatado', 'x'.repeat(501)), null)
})
