/**
 * O que a tela de acesso guarda entre recarregamentos (sessionStorage) e a regra
 * do destino depois do login. Sem React: o hook `useFluxoDeAcesso` usa daqui.
 */

export type AuthView = 'sign-in' | 'sign-up' | 'recovery' | 'codigo' | 'aguardando'

export interface EstadoLoopVerificacao {
  email: string
  senha?: string
  /** 'google': volta do Google com dispositivo novo; o código vai pela rota própria. */
  proposito: 'verificacao' | 'dispositivo' | 'recuperacao' | 'google'
  codigoDemonstracao?: string | null
  ufPreferida?: string | null
}

const CHAVE_LOOP_VERIFICACAO = 'hpvision.auth.loop_verificacao'
const CHAVE_RATE_LIMIT = 'hpvision.auth.rate_limit_ate'
const ROTAS_PUBLICAS = new Set([
  '/',
  '/landing',
  '/inicio',
  '/login',
  '/criar-conta',
  '/termos',
  '/privacidade',
  '/verificar-navegador',
  '/verificar-email',
  '/esqueci-a-senha',
  '/forgot-password',
])

/** Só caminhos internos e não públicos: `//host` e telas de acesso não valem como destino. */
export function destinoInternoValido(destino: string | undefined): destino is string {
  if (!destino?.startsWith('/') || destino.startsWith('//')) return false
  const pathname = destino.split(/[?#]/, 1)[0] ?? destino
  return !ROTAS_PUBLICAS.has(pathname)
}

export function lerLoopSalvo(): EstadoLoopVerificacao | null {
  try {
    const raw = sessionStorage.getItem(CHAVE_LOOP_VERIFICACAO)
    if (!raw) return null
    const parsed = JSON.parse(raw) as EstadoLoopVerificacao
    return parsed?.email ? parsed : null
  } catch {
    return null
  }
}

export function salvarLoop(estado: EstadoLoopVerificacao | null): void {
  try {
    if (!estado) sessionStorage.removeItem(CHAVE_LOOP_VERIFICACAO)
    else sessionStorage.setItem(CHAVE_LOOP_VERIFICACAO, JSON.stringify(estado))
  } catch {
    /* ignore */
  }
}

export function lerSegundosRateLimit(): number {
  try {
    const ate = Number(sessionStorage.getItem(CHAVE_RATE_LIMIT) || 0)
    if (!ate) return 0
    return Math.max(0, Math.ceil((ate - Date.now()) / 1000))
  } catch {
    return 0
  }
}

export function gravarSegundosRateLimit(segundos: number): void {
  try {
    sessionStorage.setItem(CHAVE_RATE_LIMIT, String(Date.now() + segundos * 1000))
  } catch {
    /* ignore */
  }
}
