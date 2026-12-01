import { Navigate, Outlet, useLocation } from 'react-router'

import { useAuthStore } from '@/stores/authStore'

/**
 * Portão da área autenticada — `jm` do gabarito.
 *
 * Sem sessão, volta para o login levando o endereço de origem no `state`, para
 * que a pessoa caia exatamente em onde estava depois de entrar. Quem saiu de
 * propósito (`intentionalSignOut`) vai para a página inicial em vez de ser
 * empurrado de volta para o formulário que acabou de deixar.
 */
export function RequireAuth() {
  const user = useAuthStore((state) => state.user)
  const sessionReady = useAuthStore((state) => state.sessionReady)
  const intentionalSignOut = useAuthStore((state) => state.intentionalSignOut)
  const location = useLocation()

  if (!sessionReady) return <div role="status" className="bg-background grid min-h-dvh place-items-center p-6">Restaurando sua sessão…</div>
  if (!user) {
    if (intentionalSignOut) return <Navigate to="/" replace />
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  return <Outlet />
}
