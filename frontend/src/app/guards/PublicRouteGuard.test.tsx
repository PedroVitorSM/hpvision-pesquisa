import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { PublicRouteGuard } from '@/app/guards/PublicRouteGuard'
import { useAuthStore } from '@/stores/authStore'
import { renderRoutes } from '@/test/render'
import type { User } from '@/types/auth'

const USUARIO_TESTE: User = {
  id: 'usr_123',
  name: 'Maria Silva',
  email: 'maria@saude.gov.br',
  role: 'analista',
  status: 'ativo',
} as User

function renderComGuard(caminhoInicial = '/login') {
  return renderRoutes(
    [
      {
        element: <PublicRouteGuard />,
        children: [
          { path: '/login', element: <div>Página de Login</div> },
          { path: '/', element: <div>Página Inicial Landing</div> },
        ],
      },
      { path: '/entrada', element: <div>Porta de entrada do app</div> },
    ],
    caminhoInicial,
  )
}

describe('PublicRouteGuard', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, intentionalSignOut: false })
  })

  it('permite acesso a rotas públicas quando o usuário não está autenticado', () => {
    renderComGuard('/login')
    expect(screen.getByText('Página de Login')).toBeInTheDocument()
  })

  it('redireciona para a porta de entrada do app quando o usuário já está autenticado', () => {
    useAuthStore.setState({ user: USUARIO_TESTE })
    renderComGuard('/login')
    expect(screen.getByText('Porta de entrada do app')).toBeInTheDocument()
    expect(screen.queryByText('Página de Login')).not.toBeInTheDocument()
  })
})
