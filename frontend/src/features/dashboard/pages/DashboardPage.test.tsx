import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fraseDaSintese } from '@/features/dashboard/componentes/SinteseDaIris'
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage'
import { dashboardService, gapService, mapService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { renderRoutes } from '@/test/render'

import type { DashboardSummary } from '@/types/domain'

const RESUMO: DashboardSummary = {
  coverage: 61.2,
  coverageDelta: 1.4,
  target: 80,
  analysedMunicipalities: 5570,
  belowReference: 3100,
  highRisk: 420,
  predictedCoverage: 63,
  predictedCoverageDelta: 1.8,
  coverageSeries: [{ year: 2024, value: 60, predicted: false }],
  monthlyDoses: null,
  completeSchedule: 50.1,
  peopleStarted: 1000,
  peopleCompleted: 501,
  dosesInYear: 3783409,
  activeUnits: 42596,
  riskDistribution: [{ level: 'baixo', municipalities: 1109 }],
  attentionRanking: [
    {
      id: '1200013',
      name: 'Porto Acre',
      uf: 'AC',
      ufName: 'Acre',
      region: 'Norte',
      coverage: 22.6,
      prediction: null,
      trend: 'up',
      risk: null,
      targetPopulation: 1000,
      updatedAt: null,
    },
  ],
  updatedAt: '2026-10-01',
  source: 'TabNet/PNI (DATASUS) · denominador IBGE',
  period: 'Até 2025',
}

function renderizar() {
  return renderRoutes([{ path: '/dashboard', element: <DashboardPage /> }], '/dashboard')
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(gapService, 'byMunicipality').mockResolvedValue({
    items: [],
    summary: null,
    source: 'RNDS',
    period: '2025',
  })
  vi.spyOn(mapService, 'values').mockResolvedValue({
    items: [],
    thresholds: [50, 65, 75, 85],
    source: 'TabNet',
    period: '2025',
  })
})

describe('DashboardPage', () => {
  it('com o microdado, mostra os indicadores dele e o ranking numerado', async () => {
    vi.spyOn(dashboardService, 'summary').mockResolvedValue(RESUMO)
    renderizar()

    expect(await screen.findByText('Esquema completo')).toBeInTheDocument()
    expect(screen.getByText('Doses aplicadas')).toBeInTheDocument()
    expect(screen.getByText('Unidades ativas')).toBeInTheDocument()
    expect(screen.getByText(/501 de 1 mil pessoas que iniciaram/)).toBeInTheDocument()
    expect(await screen.findByText('Porto Acre')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver ranking completo/ })).toHaveAttribute(
      'href',
      '/municipios?ordem=menor-cobertura',
    )
  })

  it('sem o microdado, mostra os indicadores do agregado', async () => {
    vi.spyOn(dashboardService, 'summary').mockResolvedValue({
      ...RESUMO,
      completeSchedule: null,
      dosesInYear: null,
    })
    renderizar()

    expect(await screen.findByText('Cobertura atual')).toBeInTheDocument()
    expect(screen.getByText('Meta')).toBeInTheDocument()
    expect(screen.getByText('Cobertura prevista')).toBeInTheDocument()
  })

  it('falha na consulta oferece tentar de novo', async () => {
    vi.spyOn(dashboardService, 'summary').mockRejectedValue(new Error('fora do ar'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('a síntese não inventa meta nem lacuna ausentes', () => {
    expect(fraseDaSintese({ ...RESUMO, target: null as never }, null)).toBe(
      'A cobertura observada está em 61,2%.',
    )
    expect(fraseDaSintese(RESUMO, null)).toContain('18,8 p.p. abaixo da meta')
  })

  it('429 diz que é o limite de pedidos, não falha do dado', async () => {
    vi.spyOn(dashboardService, 'summary').mockRejectedValue(
      new ApiError('Não foi possível concluir a solicitação.', 429),
    )
    renderizar()

    expect(await screen.findByText('Muitos pedidos em sequência.')).toBeInTheDocument()
    expect(screen.getByText('Aguarde alguns instantes e tente de novo.')).toBeInTheDocument()
    expect(screen.queryByText('Não foi possível carregar os dados.')).not.toBeInTheDocument()
  })
})
