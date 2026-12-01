import { afterEach, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { EntradaNoApp } from '@/app/pages/EntradaNoApp'
import { LoginPage } from './LoginPage'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { renderRoutes } from '@/test/render'

const ANALISTA = {
  id: 'teste',
  name: 'Teste',
  email: 'teste@example.test',
  role: 'analista' as const,
  status: 'ativo' as const,
  institution: null,
  lastAccessAt: null,
}

const ROTAS = [
  { path: '/login', element: <LoginPage /> },
  { path: '/entrada', element: <EntradaNoApp /> },
  { path: '/dashboard', element: <h1>Dashboard de teste</h1> },
  { path: '/iris', element: <h1>Nira de teste</h1> },
]

afterEach(() => {
  useAuthStore.setState({ user: null })
  useUIStore.setState({ startPage: '/dashboard' })
})

it('sem página inicial válida, entra pelo Dashboard', async () => {
  useAuthStore.setState({ user: ANALISTA as never })
  useUIStore.setState({ startPage: '/assistente' })
  renderRoutes(ROTAS, '/login')
  expect(await screen.findByRole('heading', { name: 'Dashboard de teste' })).toBeInTheDocument()
})

it('abre a página inicial escolhida nas Configurações', async () => {
  useAuthStore.setState({ user: ANALISTA as never })
  useUIStore.setState({ startPage: '/iris' })
  renderRoutes(ROTAS, '/login')
  expect(await screen.findByRole('heading', { name: 'Nira de teste' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Dashboard de teste' })).not.toBeInTheDocument()
})
