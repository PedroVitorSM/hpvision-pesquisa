import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ComparisonPage } from '@/features/comparison/pages/ComparisonPage'
import { municipalityService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { MunicipalityDetail } from '@/types/domain'

const MUNICIPIO_1: MunicipalityDetail = {
  id: '3550308',
  name: 'São Paulo',
  uf: 'SP',
  ufName: 'São Paulo',
  region: 'Sudeste',
  coverage: 76.9,
  prediction: 82.1,
  trend: 'stable',
  risk: 'moderado',
  targetPopulation: 1250000,
  riskFactors: [],
  coverageHistory: [
    { year: 2023, value: 74.5, predicted: false },
    { year: 2024, value: 76.9, predicted: false },
  ],
  predictionSeries: [
    { year: 2023, value: 74.5, predicted: false },
    { year: 2024, value: 76.9, predicted: false },
    { year: 2025, value: 82.1, predicted: true },
  ],
  regionalComparison: [],
  demographics: {
    population: 12000000,
    bySex: [],
    byAgeGroup: [],
    schooling: [],
    socioeconomic: [],
  },
  campaigns: [],
  updatedAt: '2025-01-15',
  source: 'PNI/RNDS',
  period: '2025',
}

const MUNICIPIO_2: MunicipalityDetail = {
  ...MUNICIPIO_1,
  id: '3509502',
  name: 'Campinas',
  coverage: 81.3,
  prediction: 86.0,
}

function renderizar(url = '/comparar') {
  return renderRoutes([{ path: '/comparar', element: <ComparisonPage /> }], url)
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('ComparisonPage', () => {
  it('exibe empty state quando nenhum município foi selecionado', () => {
    renderizar()

    expect(screen.getByText('Nenhum município selecionado')).toBeInTheDocument()
    expect(
      screen.getByText(/Escolha até 5 territórios para comparar cobertura/i),
    ).toBeInTheDocument()
  })

  it('renderiza os cartões, gráfico e tabela quando municípios estão selecionados via URL', async () => {
    vi.spyOn(municipalityService, 'detail').mockImplementation(async (id) => {
      if (id === '3550308') return MUNICIPIO_1
      if (id === '3509502') return MUNICIPIO_2
      throw new Error('Not found')
    })

    renderizar('/comparar?municipios=3550308,3509502')

    // Espera dados de ambos os municípios carregarem
    expect(await screen.findByRole('heading', { name: 'São Paulo' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Campinas' })).toBeInTheDocument()

    // Tabela comparativa
    expect(screen.getByText('Indicador')).toBeInTheDocument()
    expect(screen.getByText('População-alvo')).toBeInTheDocument()
  })
})
