import assert from 'node:assert/strict'
import { test } from 'node:test'

import { motivoInvalidoDePonto } from '../src/routes/pontos.js'

test('ponto de contato válido: com telefone ou com e-mail', () => {
  assert.equal(motivoInvalidoDePonto({ nome: 'Ana Souza', cargo: 'Coord. imunização', telefone: '+55 (11) 98765-4321' }), null)
  assert.equal(motivoInvalidoDePonto({ nome: 'Ana', email: 'ana@saude.sp.gov.br' }), null)
})

test('exige nome e ao menos um meio de contato', () => {
  assert.notEqual(motivoInvalidoDePonto({ telefone: '11987654321' }), null)
  assert.notEqual(motivoInvalidoDePonto({ nome: 'Ana' }), null)
})

test('telefone e e-mail malformados são recusados', () => {
  assert.notEqual(motivoInvalidoDePonto({ nome: 'Ana', telefone: '123' }), null)
  assert.notEqual(motivoInvalidoDePonto({ nome: 'Ana', telefone: 'abc12345678' }), null)
  assert.notEqual(motivoInvalidoDePonto({ nome: 'Ana', email: 'sem-arroba' }), null)
})
