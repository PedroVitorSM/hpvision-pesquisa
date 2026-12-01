import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ProfilePage } from '@/features/settings/pages/ProfilePage'
import { meService } from '@/services'
import { useAuthStore } from '@/stores/authStore'
import { renderRoutes } from '@/test/render'
import type { User } from '@/types/auth'
import type { ResumoDoPerfil } from '@/services'

const MOCK_USER: User = {
  id: 'usr-1',
  name: 'Dra. Ana Silva',
  email: 'ana.silva@saude.sp.gov.br',
  institution: 'Secretaria de Estado da Saúde de SP',
  role: 'pesquisador',
  status: 'ativo',
  lastAccessAt: '2026-10-24T10:00:00Z',
}

const MOCK_RESUMO: ResumoDoPerfil = {
  conversas: 14,
  perguntas: 48,
  dispositivos: 2,
  alertasTratados: 9,
  membroDesde: '2025-01-15T00:00:00Z',
  ultimoAcesso: '2026-10-24T10:00:00Z',
}

function renderizar() {
  return renderRoutes([{ path: '/perfil', element: <ProfilePage /> }], '/perfil')
}

beforeEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: MOCK_USER })
})

describe('ProfilePage', () => {
  it('renderiza os dados do perfil, métricas e abas de navegação', async () => {
    vi.spyOn(meService, 'resumo').mockResolvedValue(MOCK_RESUMO)
    renderizar()

    const titulos = await screen.findAllByText('Dra. Ana Silva')
    expect(titulos.length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('ana.silva@saude.sp.gov.br').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Pesquisador').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Secretaria de Estado da Saúde de SP')).toBeInTheDocument()
    expect(screen.getByText('Editar perfil')).toBeInTheDocument()
    expect(screen.getByText('Alterar senha')).toBeInTheDocument()
    expect(screen.getByText('Alterar e-mail')).toBeInTheDocument()
    expect(screen.getByText('Dados pessoais')).toBeInTheDocument()
    expect(screen.getByText('Meu trabalho')).toBeInTheDocument()
    expect(screen.getByText('Acessos')).toBeInTheDocument()
    expect(screen.getByText('Dispositivos')).toBeInTheDocument()
  })

  it('alterna para a aba Meu trabalho e exibe responsabilidades', async () => {
    const user = userEvent.setup()
    vi.spyOn(meService, 'resumo').mockResolvedValue(MOCK_RESUMO)
    renderizar()

    const titulos = await screen.findAllByText('Dra. Ana Silva')
    expect(titulos.length).toBeGreaterThanOrEqual(1)

    const abaTrabalho = screen.getByRole('tab', { name: /meu trabalho/i })
    await user.click(abaTrabalho)

    expect(await screen.findByText('Responsabilidades')).toBeInTheDocument()
    expect(screen.getByText('Indicadores prioritários')).toBeInTheDocument()
  })

  it('abre o modal de edição de perfil', async () => {
    const user = userEvent.setup()
    vi.spyOn(meService, 'resumo').mockResolvedValue(MOCK_RESUMO)
    renderizar()

    const titulos = await screen.findAllByText('Dra. Ana Silva')
    expect(titulos.length).toBeGreaterThanOrEqual(1)

    const botaoEditar = screen.getByRole('button', { name: /editar perfil/i })
    await user.click(botaoEditar)

    expect(await screen.findByText('Nome completo')).toBeInTheDocument()
    expect(screen.getByLabelText('Instituição / unidade')).toBeInTheDocument()
  })
})
