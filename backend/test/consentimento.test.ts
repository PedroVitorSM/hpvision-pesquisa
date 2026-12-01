import assert from 'node:assert/strict'
import { test } from 'node:test'

import { emitirConsentimento, validarConsentimento, VALIDADE_DO_CONSENTIMENTO_MS } from '../src/consentimento.js'

test('o consentimento emitido valida e devolve as escolhas', () => {
  const { valor } = emitirConsentimento({ preferencias: true, metricas: false })
  const r = validarConsentimento(valor)
  assert.ok(r)
  assert.equal(r!.preferencias, true)
  assert.equal(r!.metricas, false)
  assert.equal(r!.versao, 1)
})

test('sem cookie ou com lixo, não há escolha', () => {
  assert.equal(validarConsentimento(undefined), null)
  assert.equal(validarConsentimento(''), null)
  assert.equal(validarConsentimento('lixo'), null)
  assert.equal(validarConsentimento('a.b.c'), null)
})

test('adulterar a carga invalida a assinatura', () => {
  const { valor } = emitirConsentimento({ preferencias: false, metricas: false })
  const [, assinatura] = valor.split('.')
  const falsa = Buffer.from(JSON.stringify({ versao: 1, confirmadoEm: new Date().toISOString(), preferencias: true, metricas: true })).toString('base64url')
  assert.equal(validarConsentimento(`${falsa}.${assinatura}`), null)
})

test('passou de 12 meses ou vem do futuro: pede de novo', () => {
  const antigo = emitirConsentimento({ preferencias: true, metricas: true }, new Date(Date.now() - VALIDADE_DO_CONSENTIMENTO_MS - 86_400_000))
  assert.equal(validarConsentimento(antigo.valor), null)
  const futuro = emitirConsentimento({ preferencias: true, metricas: true }, new Date(Date.now() + 3_600_000))
  assert.equal(validarConsentimento(futuro.valor), null)
})
