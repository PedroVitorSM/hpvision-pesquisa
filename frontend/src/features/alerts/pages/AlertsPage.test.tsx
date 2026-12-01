import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AlertsPage } from '@/features/alerts/pages/AlertsPage'
import { alertService } from '@/services'
import { useAlertsStore } from '@/stores/alertsStore'
import { renderRoutes } from '@/test/render'
import type { Alert } from '@/types/domain'

const MOCK_ALERTS: Alert[] = [
  {
    id: 'alt-1',
    title: 'Queda de registro acima de 50%',
    description: 'Campinas registrou queda expressiva na aplicação de primeira dose.',
    severity: 'critico',
    municipalityId: '3509502',
    municipalityLabel: 'Campinas (SP)',
    createdAt: new Date().toISOString(),
    read: false,
    resolved: false,
  },
  {
    id: 'alt-2',
    title: 'Atraso na inserção de microdados',
    description: 'Lote semanal pendente de consolidação no SIPNI.',
    severity: 'atencao',
    municipalityId: null,
    municipalityLabel: null,
    createdAt: new Date().toISOString(),
    read: true,
    resolved: false,
  },
  {
    id: 'alt-3',
    title: 'Regularização de pendência vacinal',
    description: 'Metas atingidas na busca ativa escolar.',
    severity: 'informativo',
    municipalityId: '3550308',
    municipalityLabel: 'São Paulo (SP)',
    createdAt: new Date().toISOString(),
    read: true,
    resolved: true,
  },
]

function renderizar() {
  return renderRoutes([{ path: '/alertas', element: <AlertsPage /> }], '/alertas')
}

beforeEach(() => {
  vi.restoreAllMocks()
  useAlertsStore.getState().restore()
})

describe('AlertsPage', () => {
  it('renderiza filtros com contagens corretas e lista os alertas ativos', async () => {
    vi.spyOn(alertService, 'list').mockResolvedValue(MOCK_ALERTS)
    renderizar()

    expect(await screen.findByText('Queda de registro acima de 50%')).toBeInTheDocument()
    expect(screen.getByText('Campinas (SP)')).toBeInTheDocument()
    expect(screen.getByText('Atraso na inserção de microdados')).toBeInTheDocument()
    expect(screen.getByText('Regularização de pendência vacinal')).toBeInTheDocument()
    expect(screen.getByText('Não lido')).toBeInTheDocument()
    expect(screen.getByText('Resolvido')).toBeInTheDocument()
    expect(screen.getAllByText('Visualizar').length).toBeGreaterThanOrEqual(1)
  })

  it('filtra por alta prioridade ao clicar no card de filtro', async () => {
    const user = userEvent.setup()
    vi.spyOn(alertService, 'list').mockResolvedValue(MOCK_ALERTS)
    renderizar()

    expect(await screen.findByText('Queda de registro acima de 50%')).toBeInTheDocument()

    const botaoAltaPrioridade = screen.getByRole('button', { name: /alta prioridade/i })
    await user.click(botaoAltaPrioridade)

    expect(screen.getByText('Queda de registro acima de 50%')).toBeInTheDocument()
    expect(screen.queryByText('Atraso na inserção de microdados')).not.toBeInTheDocument()
    expect(screen.queryByText('Regularização de pendência vacinal')).not.toBeInTheDocument()
  })

  it('permite limpar e restaurar os alertas da tela', async () => {
    const user = userEvent.setup()
    vi.spyOn(alertService, 'list').mockResolvedValue(MOCK_ALERTS)
    renderizar()

    expect(await screen.findByText('Queda de registro acima de 50%')).toBeInTheDocument()

    const botaoLimpar = screen.getByRole('button', { name: /limpar alertas/i })
    await user.click(botaoLimpar)

    expect(await screen.findByText('Alertas limpos')).toBeInTheDocument()
    expect(screen.queryByText('Queda de registro acima de 50%')).not.toBeInTheDocument()

    const botoesRestaurar = screen.getAllByRole('button', { name: /restaurar alertas/i })
    expect(botoesRestaurar[0]).toBeDefined()
    await user.click(botoesRestaurar[0]!)

    expect(await screen.findByText('Queda de registro acima de 50%')).toBeInTheDocument()
  })
})
