import { Navigate } from 'react-router'

import { ALL_NAV_ITEMS } from '@/constants/navigation'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'

/**
 * Porta de entrada de quem já está logado: o login, o retorno do Google e a página
 * inicial mandam para cá. Leva à tela escolhida em Configurações ("Página inicial")
 * ou, sem escolha válida para este cargo, ao painel.
 */
export function EntradaNoApp() {
  const paginaInicial = useUIStore((state) => state.startPage)
  const podeVer = useAuthStore((state) => state.can)

  const valida = ALL_NAV_ITEMS.some((item) => item.to === paginaInicial && podeVer(item.permission))
  return <Navigate to={valida ? paginaInicial : '/dashboard'} replace />
}
