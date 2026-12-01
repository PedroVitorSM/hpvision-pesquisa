import { Navigate, Outlet } from 'react-router'

import { useAuthStore } from '@/stores/authStore'

/**
 * Guarda de rotas públicas / externas — impede que usuário logado navegue em rotas
 * anônimas (como /, /login, /criar-conta, /esqueci-a-senha), redirecionando com
 * segurança para /dashboard, em conformidade com as diretrizes de segurança da sessão.
 */
export function PublicRouteGuard() {
  const user = useAuthStore((state) => state.user)

  if (user) {
    return <Navigate to="/entrada" replace />
  }

  return <Outlet />
}
