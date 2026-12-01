import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { UsersPage } from '@/features/users/pages/UsersPage'
import { adminService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { User } from '@/types/auth'

const MOCK_USERS: User[] = [
  {
    id: 'usr-1',
    name: 'Dra. Ana Silva',
    email: 'ana.silva@saude.sp.gov.br',
    institution: 'Secretaria de Estado da Saúde de SP',
    role: 'administrador',
    status: 'ativo',
    lastAccessAt: '2026-10-20T14:00:00Z',
  },
  {
    id: 'usr-2',
    name: 'Carlos Oliveira',
    email: 'carlos.oliveira@unicamp.br',
    institution: 'Unicamp',
    role: 'pesquisador',
    status: 'inativo',
    lastAccessAt: null,
  },
]

function renderizar() {
  return renderRoutes([{ path: '/admin/usuarios', element: <UsersPage /> }], '/admin/usuarios')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('UsersPage', () => {
  it('renderiza a lista de usuários com perfis e situações', async () => {
    vi.spyOn(adminService, 'users').mockResolvedValue(MOCK_USERS)
    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()
    expect(screen.getByText('ana.silva@saude.sp.gov.br')).toBeInTheDocument()
    expect(screen.getByText('Carlos Oliveira')).toBeInTheDocument()
    expect(screen.getByText('carlos.oliveira@unicamp.br')).toBeInTheDocument()
    expect(screen.getByText('Administrador')).toBeInTheDocument()
    expect(screen.getByText('Pesquisador')).toBeInTheDocument()
    expect(screen.getByText('Novo usuário')).toBeInTheDocument()
  })

  it('abre o modal de criação de novo usuário', async () => {
    const user = userEvent.setup()
    vi.spyOn(adminService, 'users').mockResolvedValue(MOCK_USERS)
    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()

    const botaoNovo = screen.getByRole('button', { name: /novo usuário/i })
    await user.click(botaoNovo)

    expect(await screen.findByText('Senha inicial')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument()
  })

  it('permite alternar a situação de um usuário', async () => {
    const user = userEvent.setup()
    vi.spyOn(adminService, 'users').mockResolvedValue(MOCK_USERS)
    const spyAtualizar = vi.spyOn(adminService, 'atualizarUsuario').mockResolvedValue({
      ...MOCK_USERS[0]!,
      status: 'inativo',
    })

    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()

    const botaoDesativar = screen.getAllByRole('button', { name: /desativar/i })
    expect(botaoDesativar[0]).toBeDefined()
    await user.click(botaoDesativar[0]!)

    expect(spyAtualizar).toHaveBeenCalledWith('usr-1', { situacao: 'inativo' })
  })

  it('renderiza empty state quando não há usuários', async () => {
    vi.spyOn(adminService, 'users').mockResolvedValue([])
    renderizar()

    expect(await screen.findByText('Nenhum usuário cadastrado')).toBeInTheDocument()
  })
})
