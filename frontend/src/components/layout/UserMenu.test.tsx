import { act, screen, waitFor, waitForElementToBeRemoved } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { UserMenu } from './UserMenu'
import { authService } from '@/services'
import { useAuthStore } from '@/stores/authStore'
import { renderRoutes } from '@/test/render'

afterEach(() => vi.restoreAllMocks())

it('aguarda o encerramento no servidor antes de desmontar a sessão e navegar', async () => {
  useAuthStore.getState().signIn({
    user: {
      id: 'usuario-menu',
      name: 'Ana Teste',
      email: 'ana@example.test',
      role: 'analista',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
  let finish!: (value: { ok: true }) => void
  const request = vi.spyOn(authService, 'signOut').mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  renderRoutes([{ path: '/', element: <UserMenu /> }], '/')
  const person = userEvent.setup()
  await person.click(screen.getByRole('button', { name: 'Conta de Ana Teste' }))
  await person.click(screen.getByRole('menuitem', { name: 'Sair' }))
  expect(request).toHaveBeenCalledWith('ana@example.test')
  expect(useAuthStore.getState().user?.id).toBe('usuario-menu')
  expect(screen.getByRole('menuitem', { name: 'Saindo…' })).toBeInTheDocument()
  await act(async () => {
    finish({ ok: true })
  })
  await waitFor(() => expect(useAuthStore.getState().user).toBeNull())
  expect(useAuthStore.getState().intentionalSignOut).toBe(true)
})

it('o item "Passeio pela plataforma" começa o passeio da Nira', async () => {
  const { usePasseio } = await import('@/features/passeio/passeioStore')
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
  useAuthStore.getState().signIn({
    user: {
      id: 'usuario-passeio',
      name: 'Ana Teste',
      email: 'ana@example.test',
      role: 'analista',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
  renderRoutes([{ path: '/', element: <UserMenu /> }], '/')
  const person = userEvent.setup()
  await person.click(screen.getByRole('button', { name: 'Conta de Ana Teste' }))
  await person.click(await screen.findByRole('menuitem', { name: 'Passeio pela plataforma' }))
  expect(usePasseio.getState().ativo).toBe(true)
  act(() => useAuthStore.getState().signOut())
})

it('começando pelo menu da conta, o foco vai para o Próximo do balão', async () => {
  const { Passeio } = await import('@/features/passeio/Passeio')
  const { usePasseio } = await import('@/features/passeio/passeioStore')
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
  useAuthStore.getState().signIn({
    user: {
      id: 'usuario-foco',
      name: 'Ana Teste',
      email: 'ana@example.test',
      role: 'analista',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
  renderRoutes(
    [
      {
        path: '/dashboard',
        element: (
          <>
            <UserMenu />
            <Passeio />
          </>
        ),
      },
    ],
    '/dashboard',
  )
  /* O jsdom não implementa `inert`; aqui ele vale como no navegador: nada dentro dele recebe foco. */
  const focar = HTMLElement.prototype.focus
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
    this: HTMLElement,
    opcoes?: FocusOptions,
  ) {
    if (!this.closest('[inert]')) focar.call(this, opcoes)
  })
  const person = userEvent.setup()
  await person.click(screen.getByRole('button', { name: 'Conta de Ana Teste' }))
  await person.click(await screen.findByRole('menuitem', { name: 'Passeio pela plataforma' }))
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  // o menu devolve o foco ao seu botão só quando termina de sair (animação de saída)
  await waitForElementToBeRemoved(() => screen.queryByRole('menu'))
  await new Promise((r) => setTimeout(r, 50))
  expect(screen.getByRole('button', { name: 'Próximo' })).toHaveFocus()
  act(() => usePasseio.getState().encerrar('pulado'))
  act(() => useAuthStore.getState().signOut())
})

it('Enter no item "Passeio pela plataforma" começa nas boas-vindas, sem pular a primeira parada', async () => {
  const { Passeio } = await import('@/features/passeio/Passeio')
  const { usePasseio } = await import('@/features/passeio/passeioStore')
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
  useAuthStore.getState().signIn({
    user: {
      id: 'usuario-enter',
      name: 'Ana Teste',
      email: 'ana@example.test',
      role: 'analista',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
  renderRoutes(
    [
      {
        path: '/dashboard',
        element: (
          <>
            <UserMenu />
            <Passeio />
          </>
        ),
      },
    ],
    '/dashboard',
  )
  const person = userEvent.setup()
  await person.click(screen.getByRole('button', { name: 'Conta de Ana Teste' }))
  const item = await screen.findByRole('menuitem', { name: 'Passeio pela plataforma' })
  act(() => item.focus())
  await person.keyboard('{Enter}')
  expect(await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })).toBeInTheDocument()
  expect(usePasseio.getState().indice).toBe(0)
  act(() => usePasseio.getState().encerrar('pulado'))
  act(() => useAuthStore.getState().signOut())
})
