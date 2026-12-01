import assert from 'node:assert/strict'
import { test } from 'node:test'

import { motivoInvalidoDeAcao } from '../src/routes/acoes.js'

const valida = {
  id: '3f2b8c1e-9d4a-4b7e-8a11-2c5d6e7f8091',
  codIbge: '3550308',
  tipo: 'escola',
  feitaEm: '2026-10-30',
  abordados: 40,
  encaminhados: 12,
  motivos: { medo_efeitos: 10, nao_sabia: 8 },
}
const hoje = new Date('2026-10-31T12:00:00Z')

test('uma ação válida passa', () => {
  assert.equal(motivoInvalidoDeAcao(valida, hoje), null)
  assert.equal(motivoInvalidoDeAcao({ ...valida, motivos: undefined, observacao: 'Escola municipal' }, hoje), null)
})

test('encaminhados e motivos não passam de abordados', () => {
  assert.notEqual(motivoInvalidoDeAcao({ ...valida, encaminhados: 41 }, hoje), null)
  assert.notEqual(motivoInvalidoDeAcao({ ...valida, motivos: { medo_efeitos: 30, nao_sabia: 11 } }, hoje), null)
})

test('só números, motivos conhecidos e datas que já existem', () => {
  assert.notEqual(motivoInvalidoDeAcao({ ...valida, abordados: '40' }, hoje), null)
  assert.notEqual(motivoInvalidoDeAcao({ ...valida, motivos: { nome_da_crianca: 1 } }, hoje), null)
  assert.notEqual(motivoInvalidoDeAcao({ ...valida, feitaEm: '2026-12-01' }, hoje), null)
  assert.notEqual(motivoInvalidoDeAcao({ ...valida, tipo: 'outro' }, hoje), null)
})
