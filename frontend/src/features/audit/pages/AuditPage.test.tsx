import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { porDia } from '@/features/audit/hooks/useTrilha'
import { AuditPage } from '@/features/audit/pages/AuditPage'
import { adminService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { AuditEntry } from '@/types/operations'

const MOCK_AUDIT: AuditEntry[] = [
  {
    id: 'aud-1',
    at: '2026-10-22T10:15:00Z',
    userName: 'Dra. Ana Silva',
    userEmail: 'ana.silva@saude.sp.gov.br',
    action: 'login',
    resource: '/auth/login',
    result: 'sucesso',
    ip: '189.120.45.12',
  },
  {
    id: 'aud-2',
    at: '2026-10-22T11:00:00Z',
    userName: 'Carlos Oliveira',
    userEmail: 'carlos.oliveira@unicamp.br',
    action: 'exportar_relatorio',
    resource: '/relatorios/cobertura-municipal',
    result: 'negado',
    ip: '143.106.1.5',
  },
]

function renderizar() {
  return renderRoutes([{ path: '/admin/auditoria', element: <AuditPage /> }], '/admin/auditoria')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('AuditPage', () => {
  it('renderiza os registros de auditoria com ações e resultados', async () => {
    vi.spyOn(adminService, 'audit').mockResolvedValue(MOCK_AUDIT)
    renderizar()

    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()
    expect(screen.getByText('ana.silva@saude.sp.gov.br')).toBeInTheDocument()
    expect(screen.getByText('Carlos Oliveira')).toBeInTheDocument()
    expect(screen.getByText('carlos.oliveira@unicamp.br')).toBeInTheDocument()
    expect(screen.getByText('/auth/login')).toBeInTheDocument()
    expect(screen.getByText('/relatorios/cobertura-municipal')).toBeInTheDocument()
    expect(screen.getByText('sucesso')).toBeInTheDocument()
    expect(screen.getByText('negado')).toBeInTheDocument()
  })

  it('não oferece exportar: a auditoria não é um conjunto de dados do HPV', async () => {
    vi.spyOn(adminService, 'audit').mockResolvedValue(MOCK_AUDIT)
    renderizar()
    expect(await screen.findByText('Dra. Ana Silva')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /exportar|baixar dados/i })).not.toBeInTheDocument()
  })

  it('agrupa a trilha por dia, do mais recente ao mais antigo', () => {
    const antigo: AuditEntry = { ...MOCK_AUDIT[0]!, id: 'aud-0', at: '2026-10-20T12:00:00Z' }
    const dias = porDia([antigo, ...MOCK_AUDIT])
    expect(dias.map((d) => d.registros.map((r) => r.id))).toEqual([['aud-2', 'aud-1'], ['aud-0']])
  })

  it('renderiza empty state quando não há registros correspondentes', async () => {
    vi.spyOn(adminService, 'audit').mockResolvedValue([])
    renderizar()

    expect(await screen.findByText('Nenhum registro encontrado')).toBeInTheDocument()
  })
})
