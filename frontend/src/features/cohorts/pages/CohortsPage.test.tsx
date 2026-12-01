import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CohortsPage } from '@/features/cohorts/pages/CohortsPage'
import { cohortService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { CohortOverview } from '@/types/domain'

const MOCK_COHORTS: CohortOverview = {
  updatedAt: '2026-10-01',
  referenceCoverage: 90.0,
  cohorts: [
    {
      birthYear: 2011,
      ageLabel: '14 anos',
      targetPopulation: 145000,
      firstDose: 86.4,
      secondDose: 74.2,
      status: 'em-vacinacao',
    },
    {
      birthYear: 2010,
      ageLabel: '15 anos',
      targetPopulation: 148000,
      firstDose: 88.0,
      secondDose: 78.5,
      status: 'encerrada',
    },
  ],
  source: 'TabNet/PNI (DATASUS)',
  period: '2025',
}

function renderizar() {
  return renderRoutes([{ path: '/coortes', element: <CohortsPage /> }], '/coortes')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('CohortsPage', () => {
  it('renderiza os KPIs, gráfico de barras e tabela de coortes', async () => {
    vi.spyOn(cohortService, 'overview').mockResolvedValue(MOCK_COHORTS)
    renderizar()

    expect(await screen.findByText('Coorte 2011 — 14 anos')).toBeInTheDocument()
    expect(screen.getByText('Coortes acompanhadas')).toBeInTheDocument()
    expect(screen.getByText('Ainda em vacinação')).toBeInTheDocument()
    expect(screen.getByText('População-alvo somada')).toBeInTheDocument()
    expect(screen.getByText('Menor esquema completo')).toBeInTheDocument()
    expect(screen.getByText('Detalhe por coorte')).toBeInTheDocument()
  })

  it('exibe estado de erro ao falhar carregamento e botão para tentar novamente', async () => {
    vi.spyOn(cohortService, 'overview').mockRejectedValue(new Error('Erro de conexão'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
