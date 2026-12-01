import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ExperimentsPage } from '@/features/models/pages/ExperimentsPage'
import { modelService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { Experiment } from '@/types/operations'

const MOCK_EXPERIMENTS: Experiment[] = [
  {
    id: 'exp-1',
    model: 'Prophet Sazonal',
    version: '2.4.0',
    runAt: '2026-10-15T14:30:00Z',
    dataset: 'sp-2019-2025-v3',
    status: 'concluido',
    metrics: [
      { label: 'MAE', value: 3.2, unit: 'p.p.' },
      { label: 'RMSE', value: 4.5, unit: 'p.p.' },
    ],
    notes: 'Treinamento completo com ajuste fino de feriados estaduais.',
  },
  {
    id: 'exp-2',
    model: 'LightGBM Baseline',
    version: '1.1.0',
    runAt: '2026-10-10T10:00:00Z',
    dataset: 'sp-2019-2024-v2',
    status: 'falhou',
    metrics: [],
    notes: 'Memória insuficiente durante a otimização de hiperparâmetros.',
  },
]

function renderizar() {
  return renderRoutes(
    [{ path: '/modelos/experimentos', element: <ExperimentsPage /> }],
    '/modelos/experimentos',
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('ExperimentsPage', () => {
  it('renderiza a lista de experimentos e seus status', async () => {
    vi.spyOn(modelService, 'experiments').mockResolvedValue(MOCK_EXPERIMENTS)
    renderizar()

    expect(await screen.findByText('Prophet Sazonal')).toBeInTheDocument()
    expect(screen.getByText('LightGBM Baseline')).toBeInTheDocument()
    expect(screen.getByText('Concluído')).toBeInTheDocument()
    expect(screen.getByText('Falhou')).toBeInTheDocument()
    expect(screen.getByText('sp-2019-2025-v3')).toBeInTheDocument()
    expect(screen.getByText('2 métricas')).toBeInTheDocument()
  })

  it('abre o modal com os detalhes do experimento selecionado', async () => {
    const user = userEvent.setup()
    vi.spyOn(modelService, 'experiments').mockResolvedValue(MOCK_EXPERIMENTS)
    renderizar()

    expect(await screen.findByText('Prophet Sazonal')).toBeInTheDocument()

    const botoesDetalhes = screen.getAllByRole('button', { name: /detalhes/i })
    expect(botoesDetalhes[0]).toBeDefined()
    await user.click(botoesDetalhes[0]!)

    expect(await screen.findByText('Prophet Sazonal 2.4.0')).toBeInTheDocument()
    expect(
      screen.getByText('Treinamento completo com ajuste fino de feriados estaduais.'),
    ).toBeInTheDocument()
    expect(screen.getByText('3.2 p.p.')).toBeInTheDocument()
  })

  it('renderiza empty state quando não há experimentos cadastrados', async () => {
    vi.spyOn(modelService, 'experiments').mockResolvedValue([])
    renderizar()

    expect(await screen.findByText('Nenhum experimento registrado')).toBeInTheDocument()
  })
})
