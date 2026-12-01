const CHAVE = 'hpv-landing-redir'

/**
 * A landing nova é servida pelo backend em `/` (spec 2026-10-08).
 *
 * Navegação interna do SPA para `/` recarrega a página para chegar nela.
 * Trava: se o backend não tiver a landing (ex.: Vite puro), `/` volta ao SPA
 * e o redirect se repetiria; um segundo pedido em menos de 5 s manda para
 * `/login` em vez de entrar em laço.
 */
export function LandingPage() {
  if (typeof window !== 'undefined') {
    let anterior = 0
    try {
      anterior = Number(sessionStorage.getItem(CHAVE) || 0)
      sessionStorage.setItem(CHAVE, String(Date.now()))
    } catch {
      /* Sem armazenamento: tenta redirecionar para `/` uma vez. */
    }
    window.location.replace(Date.now() - anterior < 5000 ? '/login' : '/')
  }
  return null
}
