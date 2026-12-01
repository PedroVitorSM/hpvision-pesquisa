import assert from 'node:assert/strict'
import { test } from 'node:test'

import { motivoInvalido } from '../src/routes/metas.js'

test('uma meta válida passa', () => {
  assert.equal(motivoInvalido('3550308', 2025, 90), null)
  assert.equal(motivoInvalido('3550308', 2025, 100), null)
})

test('código IBGE precisa ter 7 dígitos', () => {
  assert.notEqual(motivoInvalido('355030', 2025, 90), null)
  assert.notEqual(motivoInvalido('35503080', 2025, 90), null)
  assert.notEqual(motivoInvalido('355030A', 2025, 90), null)
})

test('ano fora da faixa ou não inteiro é recusado', () => {
  assert.notEqual(motivoInvalido('3550308', 2011, 90), null)
  assert.notEqual(motivoInvalido('3550308', 2025.5, 90), null)
  assert.notEqual(motivoInvalido('3550308', '2025', 90), null)
})

test('meta fora de (0, 100] é recusada', () => {
  assert.notEqual(motivoInvalido('3550308', 2025, 0), null)
  assert.notEqual(motivoInvalido('3550308', 2025, 100.5), null)
  assert.notEqual(motivoInvalido('3550308', 2025, Number.NaN), null)
  assert.notEqual(motivoInvalido('3550308', 2025, '90'), null)
})
