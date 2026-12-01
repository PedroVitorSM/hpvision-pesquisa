import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SettingsPage } from '@/features/settings/pages/SettingsPage'
import { useAuthStore } from '@/stores/authStore'
import { renderRoutes } from '@/test/render'
import type { User } from '@/types/auth'

const MOCK_USER: User = {
  id: 'usr-1',
  name: 'Dra. Ana Silva',
  email: 'ana.silva@saude.sp.gov.br',
  institution: 'Secretaria de Saúde',
  role: 'administrador',
  status: 'ativo',
  lastAccessAt: '2026-10-24T10:00:00Z',
}

function renderizar() {
  return renderRoutes([{ path: '/configuracoes', element: <SettingsPage /> }], '/configuracoes')
}

beforeEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: MOCK_USER })
})

describe('SettingsPage', () => {
  it('renderiza os blocos de configuração do usuário logado', async () => {
    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()
    expect(screen.getByText('Administrador')).toBeInTheDocument()
    expect(screen.getByText('Aparência')).toBeInTheDocument()
    expect(screen.getByText('Interface')).toBeInTheDocument()
    expect(screen.getByText('Alertas da minha rotina')).toBeInTheDocument()
    expect(screen.getByText('Acesso e privacidade')).toBeInTheDocument()
    expect(screen.getByText('Como você trabalha')).toBeInTheDocument()
  })

  it('permite alternar tema de cores clicando nos botões de tema', async () => {
    const user = userEvent.setup()
    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()

    const botaoEscuro = screen.getByRole('button', { name: /escuro/i })
    await user.click(botaoEscuro)

    expect(botaoEscuro).toHaveAttribute('aria-pressed', 'true')
  })

  it('permite alternar um sinal de alerta de rotina', async () => {
    const user = userEvent.setup()
    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()

    const switches = screen.getAllByRole('switch')
    expect(switches.length).toBeGreaterThan(0)
    const primeiro = switches[0]!
    const estadoInicial = primeiro.getAttribute('aria-checked')
    await user.click(primeiro)
    expect(primeiro.getAttribute('aria-checked')).not.toBe(estadoInicial)
  })
})
