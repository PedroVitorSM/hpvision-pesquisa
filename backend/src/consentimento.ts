import { createHmac, timingSafeEqual } from 'node:crypto'

import { JWT_SECRET } from './config.js'

/**
 * Consentimento de cookies (LGPD), com validação de verdade.
 *
 * O registro vive num cookie ASSINADO (`hpv_consentimento`) que só o servidor entende: quem adultera o
 * valor, troca a versão ou copia de outro navegador sem a assinatura volta a ser tratado como "sem
 * escolha". Se a pessoa apaga os cookies do navegador, o cookie some e o aviso reaparece — é essa a
 * regra. Não há cópia em `localStorage` que sustente a decisão.
 */
export const COOKIE_CONSENTIMENTO = 'hpv_consentimento'
export const VERSAO_DO_CONSENTIMENTO = 1
/** Validade de 12 meses: pede-se a escolha de novo depois disso (orientação da ANPD é não passar de ~13). */
export const VALIDADE_DO_CONSENTIMENTO_MS = 365 * 24 * 60 * 60 * 1000

export interface RegistroDeConsentimento {
  versao: number
  /** Quando a pessoa escolheu (ISO 8601). */
  confirmadoEm: string
  preferencias: boolean
  metricas: boolean
}

const assinar = (carga: string): string => createHmac('sha256', `consentimento:${JWT_SECRET}`).update(carga).digest('base64url')

export function emitirConsentimento(escolhas: { preferencias: boolean; metricas: boolean }, agora = new Date()): { registro: RegistroDeConsentimento; valor: string } {
  const registro: RegistroDeConsentimento = {
    versao: VERSAO_DO_CONSENTIMENTO,
    confirmadoEm: agora.toISOString(),
    preferencias: escolhas.preferencias,
    metricas: escolhas.metricas,
  }
  const carga = Buffer.from(JSON.stringify(registro)).toString('base64url')
  return { registro, valor: `${carga}.${assinar(carga)}` }
}

/** Devolve o registro se a assinatura confere, a versão é a vigente e não passou da validade; senão `null`. */
export function validarConsentimento(valor: string | undefined, agora = new Date()): RegistroDeConsentimento | null {
  if (!valor) return null
  const [carga, assinatura, sobra] = valor.split('.')
  if (!carga || !assinatura || sobra !== undefined) return null
  const esperada = Buffer.from(assinar(carga))
  const recebida = Buffer.from(assinatura)
  if (esperada.length !== recebida.length || !timingSafeEqual(esperada, recebida)) return null
  try {
    const r = JSON.parse(Buffer.from(carga, 'base64url').toString('utf8')) as Partial<RegistroDeConsentimento>
    if (r.versao !== VERSAO_DO_CONSENTIMENTO || typeof r.preferencias !== 'boolean' || typeof r.metricas !== 'boolean') return null
    const quando = Date.parse(String(r.confirmadoEm))
    if (Number.isNaN(quando) || quando > agora.getTime() + 60_000 || agora.getTime() - quando > VALIDADE_DO_CONSENTIMENTO_MS) return null
    return { versao: r.versao, confirmadoEm: new Date(quando).toISOString(), preferencias: r.preferencias, metricas: r.metricas }
  } catch {
    return null
  }
}
