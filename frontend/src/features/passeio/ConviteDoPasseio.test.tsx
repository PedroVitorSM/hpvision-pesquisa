import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it } from 'vitest'

import { ConviteDoPasseio } from './ConviteDoPasseio'
import { Passeio } from './Passeio'
import { usePasseio } from './passeioStore'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { renderRoutes } from '@/test/render'

beforeEach(() => {
  useUIStore.setState({ passeioVisto: null, preferenciasProntas: true })
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
  useAuthStore.getState().signIn({
    user: {
      id: 'adm',
      name: 'Pedro',
      email: 'p@example.test',
      role: 'administrador',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
})

afterEach(() => act(() => useAuthStore.getState().signOut()))

function Endereco() {
  const { pathname, search } = useLocation()
  return <p data-testid="endereco">{pathname + search}</p>
}

const montar = (caminho = '/dashboard') =>
  renderRoutes(
    [
      {
        path: '*',
        element: (
          <>
            <ConviteDoPasseio />
            <Passeio />
            <Endereco />
          </>
        ),
      },
    ],
    caminho,
  )

const convite = () => screen.queryByRole('region', { name: 'Convite da Nira' })

it('aparece para quem nunca viu, com as preferências prontas (dentro da plataforma não há aviso de cookies)', () => {
  montar()
  expect(convite()).toBeInTheDocument()
})

it('espera as preferências do servidor', () => {
  useUIStore.setState({ preferenciasProntas: false })
  montar()
  expect(convite()).not.toBeInTheDocument()
})

it('não aparece para quem já viu', () => {
  useUIStore.setState({ passeioVisto: 'v1' })
  montar()
  expect(convite()).not.toBeInTheDocument()
})

it('não aparece dentro da Nira', () => {
  montar('/iris')
  expect(convite()).not.toBeInTheDocument()
})

it('"Agora não" grava que já viu e some', async () => {
  const pessoa = userEvent.setup()
  montar()
  await pessoa.click(screen.getByRole('button', { name: 'Agora não' }))
  expect(useUIStore.getState().passeioVisto).toBe('v1')
  expect(convite()).not.toBeInTheDocument()
})

it('"Começar" inicia o passeio', async () => {
  const pessoa = userEvent.setup()
  montar()
  await pessoa.click(screen.getByRole('button', { name: 'Começar' }))
  expect(usePasseio.getState().ativo).toBe(true)
})

it('o link com ?passeio=1 inicia o passeio e limpa o endereço', async () => {
  montar('/dashboard?passeio=1')
  await waitFor(() => expect(usePasseio.getState().ativo).toBe(true))
  await waitFor(() => expect(screen.getByTestId('endereco').textContent).not.toContain('passeio'))
})
