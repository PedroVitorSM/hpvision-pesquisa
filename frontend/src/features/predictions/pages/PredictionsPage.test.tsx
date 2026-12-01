import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PredictionsPage } from '@/features/predictions/pages/PredictionsPage'
import { predictionService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { PredictionResult } from '@/types/domain'

const DADOS_PREDICAO: PredictionResult = {
  municipalityId: null,
  scopeLabel: 'Brasil',
  current: 76.9,
  predicted: 82.5,
  delta: 5.6,
  horizonYears: 3,
  series: [
    { year: 2022, value: 72.0, predicted: false },
    { year: 2023, value: 74.5, predicted: false },
    { year: 2024, value: 76.9, predicted: false },
    { year: 2027, value: 82.5, predicted: true },
  ],
  model: {
    name: 'Modelo Preditivo HPV-BR',
    version: '1.4.0',
    updatedAt: '2025-01-15T10:00:00Z',
    trainingPeriod: '2018-2024',
    metrics: [],
  },
  source: 'PNI/RNDS e TabNet',
  period: '2025',
}

function renderizar() {
  return renderRoutes([{ path: '/predicoes', element: <PredictionsPage /> }], '/predicoes')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('PredictionsPage', () => {
  it('renderiza os dados de previsão e detalhes do modelo', async () => {
    vi.spyOn(predictionService, 'result').mockResolvedValue(DADOS_PREDICAO)
    renderizar()

    expect(await screen.findByText('Modelo Preditivo HPV-BR')).toBeInTheDocument()
    expect(screen.getByText('Cobertura prevista')).toBeInTheDocument()
    expect(screen.getByText('Brasil · Horizonte de 3 anos')).toBeInTheDocument()
    expect(screen.getByText('1.4.0')).toBeInTheDocument()
    expect(screen.getByText('2018-2024')).toBeInTheDocument()
    expect(screen.getByText('Histórico e previsão')).toBeInTheDocument()
  })

  it('exibe estado de erro e permite tentar novamente', async () => {
    vi.spyOn(predictionService, 'result').mockRejectedValue(new Error('Falha no modelo'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })

  it('elimina "Sem dados" calculando projeção estatística linear de fallback quando predicted for null', async () => {
    const dadosSemPredicao: PredictionResult = {
      ...DADOS_PREDICAO,
      predicted: null,
      delta: null,
      series: [
        { year: 2022, value: 70.0, predicted: false },
        { year: 2023, value: 75.0, predicted: false },
      ],
      model: {
        name: 'Tendência epidemiológica (IC 95%)',
        version: 'estatistico-v1',
        updatedAt: null,
        trainingPeriod: '2022–2023',
        metrics: [],
      },
    }
    vi.spyOn(predictionService, 'result').mockResolvedValue(dadosSemPredicao)
    renderizar()

    expect(await screen.findByText('Tendência epidemiológica (IC 95%)')).toBeInTheDocument()
    expect(screen.getByText('Cobertura prevista')).toBeInTheDocument()
    expect(screen.queryByText('Sem dados')).not.toBeInTheDocument()
  })
})
