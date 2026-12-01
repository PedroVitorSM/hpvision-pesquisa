import assert from 'node:assert/strict'
import { test } from 'node:test'

import { LIMITE_POR_PAPEL, PAPEIS_DE_LOGIN_UNICO, PAPEIS_DO_SISTEMA } from '../src/db.js'

test('cada cargo tem uma única vaga de titular', () => {
  for (const papel of PAPEIS_DO_SISTEMA) assert.equal(LIMITE_POR_PAPEL[papel], 1, papel)
})

test('administrador, pesquisador e analista são de login único; visualizador não', () => {
  assert.deepEqual([...PAPEIS_DE_LOGIN_UNICO].sort(), ['administrador', 'analista', 'pesquisador'])
  assert.ok(!(PAPEIS_DE_LOGIN_UNICO as readonly string[]).includes('visualizador'))
})
