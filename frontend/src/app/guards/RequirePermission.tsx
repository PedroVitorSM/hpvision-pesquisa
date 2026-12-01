import { Outlet } from 'react-router'

import { ForbiddenPage } from '@/app/pages/ForbiddenPage'
import { useRouteMeta } from '@/app/routeMeta'
import { useAuthStore } from '@/stores/authStore'

/**
 * Portão da permissão — `Nm` do gabarito.
 *
 * A permissão vem do `handle` da rota, e não de cada tela: quem define o que
 * uma rota exige é o roteador. Sem a permissão, a pessoa vê o aviso de acesso
 * restrito — dentro do shell, com a barra intacta, porque ela ESTÁ dentro da
 * plataforma; só aquela área é que não é dela.
 */
export function RequirePermission() {
  const { meta } = useRouteMeta()
  const can = useAuthStore((state) => state.can)

  if (meta?.permission && !can(meta.permission)) return <ForbiddenPage />
  return <Outlet />
}
