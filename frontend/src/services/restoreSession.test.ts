import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { restoreSession } from './restoreSession'
import { useAuthStore } from '@/stores/authStore'
import type { User } from '@/types/auth'

const user: User = {
  id: 'a',
  name: 'Ana',
  email: 'ana@example.test',
  role: 'analista',
  status: 'ativo',
  institution: null,
  lastAccessAt: null,
}
beforeEach(() =>
  useAuthStore.setState({
    user: null,
    sessionReady: false,
    sessionRevision: 0,
    intentionalSignOut: false,
  }),
)
afterEach(() => vi.unstubAllGlobals())

it('restaura o usuário pelo cookie sem depender do cache do navegador', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user }), { status: 200 }))
  vi.stubGlobal('fetch', fetch)
  await restoreSession()
  expect(fetch).toHaveBeenCalledWith(
    '/api/me',
    expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
  )
  expect(useAuthStore.getState().user?.id).toBe('a')
  expect(useAuthStore.getState().sessionReady).toBe(true)
})
it('uma falha de rede não apaga a sessão previamente salva', async () => {
  useAuthStore.getState().signIn({ user })
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  await restoreSession()
  expect(useAuthStore.getState().user?.id).toBe('a')
})
it('respeita Sair e não restaura automaticamente a conta', async () => {
  useAuthStore.getState().signIn({ user })
  useAuthStore.getState().signOut()
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await useAuthStore.persist.rehydrate()
  await restoreSession()
  expect(fetch).not.toHaveBeenCalled()
  expect(useAuthStore.getState().user).toBeNull()
})
it('um 401 atrasado não encerra um login mais recente na mesma conta', async () => {
  useAuthStore.getState().signIn({ user })
  let resolve!: (r: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn().mockReturnValue(
      new Promise<Response>((r) => {
        resolve = r
      }),
    ),
  )
  const restoring = restoreSession()
  useAuthStore.getState().signIn({ user })
  resolve(new Response('', { status: 401 }))
  await restoring
  expect(useAuthStore.getState().user?.id).toBe('a')
})
it('uma sessão recusada pelo servidor volta para acesso anônimo', async () => {
  useAuthStore.getState().signIn({ user })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })))
  await restoreSession()
  expect(useAuthStore.getState().user).toBeNull()
})
