import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { PASTA_PUBLICA, pastasDosEstaticos } from '../src/estaticos.js'

/*
 * Na Vercel, a CDN só serve o `public/` que já está no repositório: o build que
 * gera `backend/public/` roda depois (ver decisão 019). Então a própria função
 * leva os estáticos (`includeFiles`) e o Express os entrega de lá.
 */

const BACKEND = fileURLToPath(new URL('..', import.meta.url))

test('estáticos: fora da Vercel, saem do build do frontend e da landing (Docker)', () => {
  const pastas = pastasDosEstaticos(false, '/srv')
  assert.equal(pastas.app, path.resolve('/srv', 'frontend', 'dist'))
  assert.equal(pastas.landing, path.resolve('/srv', 'frontend', 'landing', 'dist'))
})

test('estáticos: na Vercel, app e landing saem de backend/public', () => {
  const pastas = pastasDosEstaticos(true, '/var/task')
  assert.equal(pastas.app, PASTA_PUBLICA)
  assert.equal(pastas.landing, PASTA_PUBLICA)
  assert.equal(PASTA_PUBLICA, path.resolve(BACKEND, 'public'))
})

test('estáticos: vercel.json leva backend/public junto da função', () => {
  const config = JSON.parse(readFileSync(path.resolve(BACKEND, 'vercel.json'), 'utf8'))
  assert.equal(config.functions?.['src/index.ts']?.includeFiles, 'public/**')
})
