import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LoginPage } from '@/features/auth/pages/LoginPage'
import { renderRoutes } from '@/test/render'

function renderizar() {
  return renderRoutes([{ path: '/login', element: <LoginPage /> }], '/login')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('LoginPage', () => {
  it('renderiza o formulário de login com campos de e-mail e senha', async () => {
    renderizar()

    expect(await screen.findByRole('heading', { name: /entre na sua conta/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/e-mail/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^senha$/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^entrar$/i })).toBeInTheDocument()
    expect(screen.getByText(/esqueci a senha/i)).toBeInTheDocument()
    expect(screen.getByText(/criar conta/i)).toBeInTheDocument()
    expect(screen.getByText(/continuar com google/i)).toBeInTheDocument()
  })
})
