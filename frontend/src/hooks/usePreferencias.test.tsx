import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { usePreferencias } from './usePreferencias'
import { meService } from '@/services'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import type { Preferencias } from '@/types/auth'

function entrar() {
  useAuthStore.getState().signIn({
    user: {
      id: 'usuario-prefs',
      name: 'Ana Teste',
      email: 'ana@example.test',
      role: 'analista',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  useUIStore.setState({ passeioVisto: null, preferenciasProntas: false, density: 'confortavel' })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  act(() => useAuthStore.getState().signOut())
})

it('traz do servidor o "já viu o passeio" e marca as preferências como prontas', async () => {
  vi.spyOn(meService, 'preferencias').mockResolvedValue({
    passeio: { geral: 'v1' },
  } as Preferencias)
  vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
  expect(useUIStore.getState().passeioVisto).toBe('v1')
  expect(useUIStore.getState().preferenciasProntas).toBe(true)
})

it('servidor fora do ar: as preferências ficam prontas mesmo assim', async () => {
  vi.spyOn(meService, 'preferencias').mockRejectedValue(new Error('fora'))
  vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
  expect(useUIStore.getState().preferenciasProntas).toBe(true)
})

it('trocar a densidade depois de ver o passeio não apaga o "já viu" no servidor', async () => {
  vi.spyOn(meService, 'preferencias').mockResolvedValue({})
  const salvar = vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
  act(() => useUIStore.getState().marcarPasseioVisto('v1'))
  act(() => useUIStore.getState().setDensity('compacta'))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(800)
  })
  expect(salvar.mock.calls.at(-1)?.[0]).toMatchObject({
    densidade: 'compacta',
    passeio: { geral: 'v1' },
  })
})

it('ao sair da conta as preferências deixam de estar prontas', async () => {
  vi.spyOn(meService, 'preferencias').mockResolvedValue({})
  vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
  act(() => useAuthStore.getState().signOut())
  expect(useUIStore.getState().preferenciasProntas).toBe(false)
})

it('passeio encerrado antes de o servidor responder: o "já viu" não se perde e sobe', async () => {
  let responder: (p: Preferencias) => void = () => undefined
  vi.spyOn(meService, 'preferencias').mockReturnValue(
    new Promise<Preferencias>((r) => {
      responder = r
    }),
  )
  const salvar = vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  // ?passeio=1 com o servidor acordando: a pessoa pula o passeio antes da resposta
  act(() => useUIStore.getState().marcarPasseioVisto('v1'))
  await act(async () => {
    responder({} as Preferencias)
    await vi.advanceTimersByTimeAsync(10)
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(800)
  })
  expect(useUIStore.getState().passeioVisto).toBe('v1')
  expect(salvar.mock.calls.at(-1)?.[0]).toMatchObject({ passeio: { geral: 'v1' } })
})

it('roteiro novo (v2) encerrado antes da resposta, com v1 no servidor: vale o v2 e ele sobe', async () => {
  let responder: (p: Preferencias) => void = () => undefined
  vi.spyOn(meService, 'preferencias').mockReturnValue(
    new Promise<Preferencias>((r) => {
      responder = r
    }),
  )
  const salvar = vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  act(() => useUIStore.getState().marcarPasseioVisto('v2'))
  await act(async () => {
    responder({ passeio: { geral: 'v1' } } as Preferencias)
    await vi.advanceTimersByTimeAsync(10)
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(800)
  })
  expect(useUIStore.getState().passeioVisto).toBe('v2')
  expect(salvar.mock.calls.at(-1)?.[0]).toMatchObject({ passeio: { geral: 'v2' } })
})

it('o "já viu" que uma conta marcou nesta aba não passa para a próxima que entrar', async () => {
  let responder: (p: Preferencias) => void = () => undefined
  vi.spyOn(meService, 'preferencias').mockReturnValue(
    new Promise<Preferencias>((r) => {
      responder = r
    }),
  )
  vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  act(() => useUIStore.getState().marcarPasseioVisto('v1'))
  act(() => useAuthStore.getState().signOut())
  vi.spyOn(meService, 'preferencias').mockResolvedValue({})
  act(() => entrar())
  await act(async () => {
    responder({} as Preferencias)
    await vi.advanceTimersByTimeAsync(800)
  })
  expect(useUIStore.getState().passeioVisto).toBeNull()
})

it('o "já viu" de outra conta neste navegador não passa para a conta nova (o servidor manda)', async () => {
  useUIStore.setState({ passeioVisto: 'v1' })
  vi.spyOn(meService, 'preferencias').mockResolvedValue({})
  const salvar = vi.spyOn(meService, 'salvarPreferencias').mockResolvedValue({})
  entrar()
  renderHook(() => usePreferencias())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
  expect(useUIStore.getState().passeioVisto).toBeNull()
  act(() => useUIStore.getState().setDensity('compacta'))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(800)
  })
  expect(salvar.mock.calls.at(-1)?.[0]).not.toHaveProperty('passeio')
})
