import assert from 'node:assert/strict'
import { test } from 'node:test'

import { lerRecorte } from '../src/irisDados.js'

/*
 * O site manda a faixa e a dose com hífen (`9-14`, `esquema-completo`, os
 * tipos de `frontend/src/types/domain.ts`), e é assim que a API aceita.
 * Antes, o filtro do backend só deixava passar letras, números e `_`: o hífen
 * fazia o valor virar "todas" sem aviso, e a Nira ignorava o filtro do painel.
 */
test('a Nira mantém a faixa e a dose escolhidas no painel', () => {
  const r = lerRecorte({ periodo: '2025-2025', uf: 'SP', faixaEtaria: '9-14', sexo: 'feminino', dose: 'esquema-completo' })
  assert.equal(r.faixaEtaria, '9-14')
  assert.equal(r.dose, 'esquema-completo')
  assert.equal(r.sexo, 'feminino')
})

test('o que não é valor simples continua caindo no padrão', () => {
  const r = lerRecorte({ faixaEtaria: '9-14&uf=RJ', dose: '../x', sexo: 'A B' })
  assert.equal(r.faixaEtaria, 'todas')
  assert.equal(r.dose, 'todas')
  assert.equal(r.sexo, 'todos')
})
