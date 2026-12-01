import { screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MunicipalityDetailPage } from '@/features/municipalities/pages/MunicipalityDetailPage'
import { municipalityService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { MunicipalityDetail } from '@/types/domain'

const DETALHE_MUNICIPIO: MunicipalityDetail = {
  id: '3509502',
  name: 'Campinas',
  uf: 'SP',
  ufName: 'São Paulo',
  region: 'Sudeste',
  coverage: 81.4,
  prediction: 83.0,
  trend: 'up',
  risk: 'baixo',
  targetPopulation: 65000,
  updatedAt: '2026-10-01',
  coverageHistory: [
    { year: 2023, value: 78.5, predicted: false },
    { year: 2024, value: 81.4, predicted: false },
  ],
  predictionSeries: [
    { year: 2025, value: 82.2, predicted: true },
    { year: 2026, value: 83.0, predicted: true },
  ],
  regionalComparison: [
    { scope: 'municipio', label: 'Campinas', coverage: 81.4 },
    { scope: 'estado', label: 'São Paulo', coverage: 78.2 },
    { scope: 'brasil', label: 'Brasil', coverage: 74.0 },
  ],
  demographics: {
    population: 1213000,
    byAgeGroup: [
      { label: '9 a 14 anos', value: 65000 },
      { label: '15 a 19 anos', value: 58000 },
    ],
    bySex: [
      { label: 'Feminino', value: 610000 },
      { label: 'Masculino', value: 603000 },
    ],
    schooling: [
      { label: 'Fundamental', value: 45.0 },
      { label: 'Médio', value: 35.0 },
    ],
    socioeconomic: [
      { label: 'IDHM', value: 0.805, unit: '' },
      { label: 'PIB per capita', value: 58200, unit: 'R$' },
    ],
  },
  riskFactors: [
    { label: 'Cobertura vacinal', description: 'Cobertura acima de 80%', direction: 'reduz' },
  ],
  campaigns: [],
  source: 'TabNet/PNI',
  sourceUrl: 'https://datasus.saude.gov.br',
  period: '2025',
}

function renderizar(id = '3509502') {
  return renderRoutes(
    [{ path: '/municipios/:id', element: <MunicipalityDetailPage /> }],
    `/municipios/${id}`,
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('MunicipalityDetailPage', () => {
  it('renderiza os 6 cartões de métricas harmonizados', async () => {
    vi.spyOn(municipalityService, 'detail').mockResolvedValue(DETALHE_MUNICIPIO)
    renderizar()

    expect(await screen.findByRole('heading', { name: 'Campinas' })).toBeInTheDocument()
    expect(screen.getByText('São Paulo • Brasil')).toBeInTheDocument()

    // 6 MetricCards harmonizados
    expect(screen.getAllByText('Cobertura').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Predição').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('População-alvo')).toBeInTheDocument()
    expect(screen.getByText('Tendência')).toBeInTheDocument()
    expect(screen.getAllByText('Risco').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Última atualização')).toBeInTheDocument()
  })

  it('permite navegar entre as abas da ficha municipal', async () => {
    vi.spyOn(municipalityService, 'detail').mockResolvedValue(DETALHE_MUNICIPIO)
    renderizar()

    expect(await screen.findByRole('heading', { name: 'Campinas' })).toBeInTheDocument()

    // Aba Cobertura
    const abaCobertura = screen.getByRole('tab', { name: 'Cobertura' })
    fireEvent.keyDown(abaCobertura, { key: 'Enter' })
    expect(await screen.findByText('Cobertura por ano')).toBeInTheDocument()

    // Aba Predição
    const abaPredicao = screen.getByRole('tab', { name: 'Predição' })
    fireEvent.keyDown(abaPredicao, { key: 'Enter' })
    expect(await screen.findByText('Histórico e previsão')).toBeInTheDocument()
  })

  it('exibe estado de erro e botão de recarregar', async () => {
    vi.spyOn(municipalityService, 'detail').mockRejectedValue(new Error('Erro de conexão'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
