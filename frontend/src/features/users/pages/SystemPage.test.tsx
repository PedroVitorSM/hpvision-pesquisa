import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemPage } from '@/features/users/pages/SystemPage'
import { adminService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { SystemComponent } from '@/types/operations'

const MOCK_SYSTEM: SystemComponent[] = [
  {
    id: 'api',
    name: 'API Express',
    detail: 'Servidor HTTP e rotas analíticas respondendo normalmente.',
    status: 'operacional',
    latencyMs: 14,
    checkedAt: '2026-10-24T12:00:00Z',
  },
  {
    id: 'database',
    name: 'Banco SQLite / Parquet',
    detail: 'Base consolidada com microdados 2014-2026.',
    status: 'operacional',
    latencyMs: 5,
    checkedAt: '2026-10-24T12:00:00Z',
  },
  {
    id: 'email',
    name: 'Servidor de E-mail',
    detail: 'Configurado para envio de notificações e redefinição de senha.',
    status: 'atencao',
    latencyMs: 120,
    checkedAt: '2026-10-24T12:00:00Z',
  },
]

function renderizar() {
  return renderRoutes([{ path: '/admin/sistema', element: <SystemPage /> }], '/admin/sistema')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('SystemPage', () => {
  it('renderiza os componentes do sistema, status e latências', async () => {
    vi.spyOn(adminService, 'system').mockResolvedValue({ componentes: MOCK_SYSTEM, base: { municipios: 5571, municipiosComDoses: 5570, registrosDeDoses: 100260, dosesAplicadas: 1234567, registrosDeCobertura: 500907, anoInicial: 2014, anoFinal: 2025, tamanhoBytes: 421576704, atualizadoEm: '2026-11-03T12:16:00Z' } })
    renderizar()

    expect(await screen.findByText('API Express')).toBeInTheDocument()
    expect(screen.getByText('Banco SQLite / Parquet')).toBeInTheDocument()
    expect(screen.getByText('Servidor de E-mail')).toBeInTheDocument()
    expect(screen.getByText('402 MB')).toBeInTheDocument()
    expect(screen.getByText('2014 – 2025')).toBeInTheDocument()
  })
})
