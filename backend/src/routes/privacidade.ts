import { Router, type Request } from 'express'

import { cookieSeguro, lerCookie } from '../auth.js'
import {
  COOKIE_CONSENTIMENTO,
  emitirConsentimento,
  VALIDADE_DO_CONSENTIMENTO_MS,
  validarConsentimento,
} from '../consentimento.js'
import { limitar } from '../limite.js'
import { registrarLog } from '../logs.js'
import { falhar } from '../usuarios.js'

/**
 * Consentimento de cookies — `/api/privacidade/consentimento`. Público (vale antes do login).
 *
 *  - GET    diz se ESTE navegador tem uma escolha válida (assinatura, versão e validade conferidas);
 *  - POST   grava a escolha num cookie assinado e devolve a confirmação;
 *  - DELETE apaga a escolha (a pessoa quer decidir de novo).
 */
export const privacidadeRoutes = Router()

const MINUTO = 60_000
privacidadeRoutes.use('/privacidade', limitar('privacidade', 60, MINUTO))

const opcoesDoCookie = (request: Request) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: cookieSeguro(request),
  path: '/',
})

const lerRegistro = (request: Request) => validarConsentimento(lerCookie(request, COOKIE_CONSENTIMENTO))

privacidadeRoutes.get('/privacidade/consentimento', (request, response) => {
  response.setHeader('Cache-Control', 'no-store')
  const consentimento = lerRegistro(request)
  response.json({ valido: consentimento !== null, consentimento })
})

privacidadeRoutes.post('/privacidade/consentimento', async (request, response) => {
  const { preferencias, metricas } = (request.body ?? {}) as Record<string, unknown>
  if (typeof preferencias !== 'boolean' || typeof metricas !== 'boolean') {
    falhar(response, 400, 'dados-invalidos', 'Informe preferencias e metricas (verdadeiro ou falso).')
    return
  }
  const { registro, valor } = emitirConsentimento({ preferencias, metricas })
  response.cookie(COOKIE_CONSENTIMENTO, valor, { ...opcoesDoCookie(request), maxAge: VALIDADE_DO_CONSENTIMENTO_MS })
  response.setHeader('Cache-Control', 'no-store')
  /* Prova de consentimento (LGPD art. 8º): quando, o que foi escolhido e a versão do aviso. Sem dado pessoal além do IP que o log já guarda. */
  await registrarLog('privacidade.consentimento', request, { versao: registro.versao, preferencias, metricas }).catch(() => undefined)
  response.status(201).json({ ok: true, valido: true, consentimento: registro })
})

privacidadeRoutes.delete('/privacidade/consentimento', async (request, response) => {
  response.clearCookie(COOKIE_CONSENTIMENTO, opcoesDoCookie(request))
  response.setHeader('Cache-Control', 'no-store')
  await registrarLog('privacidade.consentimento-removido', request).catch(() => undefined)
  response.json({ ok: true, valido: false, consentimento: null })
})
