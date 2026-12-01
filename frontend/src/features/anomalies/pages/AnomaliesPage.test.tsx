import { screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AnomaliesPage } from '@/features/anomalies/pages/AnomaliesPage'
import { anomalyService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { AnomalyOverview } from '@/types/domain'

const MOCK_ANOMALIAS: AnomalyOverview = {
  updatedAt: '2026-10-01',
  open: 12,
  critical: 3,
  resolvedThisMonth: 8,
  source: 'Painel de Auditoria e Farrington/STL',
  period: '2024',
  anomalies: [
    {
      id: 'anom-1',
      municipalityId: '3550308',
      municipalityLabel: 'São Paulo (SP)',
      kind: 'entrada-de-fora',
      severity: 'critico',
      detectedAt: '2026-09-15',
      description: 'Volume de primeiras doses em não residentes 34% acima do desvio histórico.',
      status: 'aberta',
    },
    {
      id: 'anom-2',
      municipalityId: '3509502',
      municipalityLabel: 'Campinas (SP)',
      kind: 'dose-fora-de-faixa',
      severity: 'atencao',
      detectedAt: '2026-09-20',
      description: 'Registros de dose única aplicados fora da faixa recomendada de 9 a 14 anos.',
      status: 'resolvida',
    },
  ],
}

function renderizar() {
  return renderRoutes([{ path: '/anomalias', element: <AnomaliesPage /> }], '/anomalias')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('AnomaliesPage', () => {
  it('renderiza os KPIs de anomalias, tabela e filtros de situação', async () => {
    vi.spyOn(anomalyService, 'overview').mockResolvedValue(MOCK_ANOMALIAS)
    renderizar()

    expect(await screen.findByText('Ocorrências')).toBeInTheDocument()
    expect(screen.getByText('Anomalias abertas')).toBeInTheDocument()
    expect(screen.getByText('Severidade crítica')).toBeInTheDocument()
    expect(screen.getByText('Resolvidas no mês')).toBeInTheDocument()

    // Itens na tabela
    expect(screen.getByText('São Paulo (SP)')).toBeInTheDocument()
    expect(screen.getByText('Campinas (SP)')).toBeInTheDocument()
    expect(screen.getByText('Registro em não morador')).toBeInTheDocument()
    expect(screen.getByText('Dose fora de faixa')).toBeInTheDocument()
  })

  it('permite filtrar por anomalias resolvidas', async () => {
    vi.spyOn(anomalyService, 'overview').mockResolvedValue(MOCK_ANOMALIAS)
    renderizar()

    expect(await screen.findByText('Ocorrências')).toBeInTheDocument()

    const botaoResolvidas = screen.getByRole('button', { name: 'Resolvidas' })
    fireEvent.click(botaoResolvidas)

    // Apenas Campinas deve aparecer pois está resolvida
    expect(screen.getByText('Campinas (SP)')).toBeInTheDocument()
    expect(screen.queryByText('São Paulo (SP)')).not.toBeInTheDocument()
  })

  it('exibe estado de erro e permite nova tentativa', async () => {
    vi.spyOn(anomalyService, 'overview').mockRejectedValue(new Error('Falha no serviço'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
