import { act, screen, waitFor } from '@testing-library/react'
import { Toaster, toast } from 'sonner'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { AlertaToastLateral } from './AlertaToastLateral'
import { usePasseio } from '@/features/passeio/passeioStore'
import { alertService } from '@/services'
import { useAlertsStore } from '@/stores/alertsStore'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { renderRoutes } from '@/test/render'
import type { Alert } from '@/types/domain'

const ALERTA: Alert = {
  id: 'a-passeio',
  title: 'Lacuna alta',
  description: '',
  severity: 'critico',
  municipalityId: '3552205',
  municipalityLabel: 'Sorocaba (SP)',
  createdAt: new Date().toISOString(),
  read: false,
  resolved: false,
  source: 'RNDS',
  indicator: 'Pessoas sem a 1ª dose',
  value: '20279',
  referenceDate: '2026-12-31',
}

beforeEach(() => {
  useAlertsStore.getState().restore()
  vi.spyOn(alertService, 'list').mockResolvedValue([ALERTA])
  useUIStore.setState({ avisosDeAlertaNaTela: true, passeioVisto: 'v1', preferenciasProntas: true })
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
})

afterEach(() => {
  vi.restoreAllMocks()
  act(() => useAuthStore.getState().signOut())
})

it('durante o passeio o aviso de alerta não salta; quando o passeio acaba, aparece', async () => {
  const custom = vi.spyOn(toast, 'custom')
  usePasseio.setState({ ativo: true })
  renderRoutes([{ path: '/', element: <AlertaToastLateral /> }], '/')
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50))
  })
  expect(custom).not.toHaveBeenCalled()
  act(() => usePasseio.setState({ ativo: false }))
  await waitFor(() => expect(custom).toHaveBeenCalled())
})

it('aviso que já estava na tela quando o passeio começa sai sem ser dado por visto e volta no fim', async () => {
  renderRoutes(
    [
      {
        path: '/',
        element: (
          <>
            <Toaster />
            <AlertaToastLateral />
          </>
        ),
      },
    ],
    '/',
  )
  expect(await screen.findByText(/Lacuna alta/)).toBeInTheDocument()
  act(() => usePasseio.setState({ ativo: true }))
  await waitFor(() => expect(screen.queryByText(/Lacuna alta/)).not.toBeInTheDocument())
  expect(useAlertsStore.getState().dispensados).not.toContain('a-passeio')
  act(() => usePasseio.setState({ ativo: false }))
  expect(await screen.findByText(/Lacuna alta/)).toBeInTheDocument()
})

it('no primeiro login o aviso espera as preferências do servidor (o convite vem antes)', async () => {
  const custom = vi.spyOn(toast, 'custom')
  useUIStore.setState({ preferenciasProntas: false })
  renderRoutes([{ path: '/', element: <AlertaToastLateral /> }], '/')
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50))
  })
  expect(custom).not.toHaveBeenCalled()
  act(() => useUIStore.setState({ preferenciasProntas: true }))
  await waitFor(() => expect(custom).toHaveBeenCalled())
})

it('com o convite do passeio na tela o aviso de alerta espera', async () => {
  const custom = vi.spyOn(toast, 'custom')
  useUIStore.setState({ passeioVisto: null })
  useAuthStore.getState().signIn({
    user: {
      id: 'u',
      name: 'Ana',
      email: 'a@example.test',
      role: 'analista',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
  renderRoutes([{ path: '/', element: <AlertaToastLateral /> }], '/')
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50))
  })
  expect(custom).not.toHaveBeenCalled()
})
