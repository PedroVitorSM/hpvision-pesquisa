import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ModelPage } from '@/features/models/pages/ModelPage'
import { modelService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { ModelInfo } from '@/types/domain'

const MOCK_MODEL_INFO: ModelInfo = {
  name: 'Prophet Sazonal HPVISION',
  version: '2.4.0',
  updatedAt: '2026-10-15',
  trainingPeriod: '2019-2025',
  metrics: [
    { label: 'MAE', value: 3.2, unit: 'p.p.' },
    { label: 'RMSE', value: 4.5, unit: 'p.p.' },
    { label: 'R²', value: 0.89, unit: null },
  ],
}

function renderizar() {
  return renderRoutes([{ path: '/modelos', element: <ModelPage /> }], '/modelos')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('ModelPage', () => {
  it('renderiza o modelo ativo, versão e métricas de desempenho', async () => {
    vi.spyOn(modelService, 'active').mockResolvedValue(MOCK_MODEL_INFO)
    renderizar()

    expect(await screen.findByText('Prophet Sazonal HPVISION')).toBeInTheDocument()
    expect(screen.getByText('Modelo Preditivo')).toBeInTheDocument()
    expect(screen.getByText('2.4.0')).toBeInTheDocument()
    expect(screen.getByText('2019-2025')).toBeInTheDocument()
    expect(screen.getByText('MAE')).toBeInTheDocument()
    expect(screen.getByText('3.2 p.p.')).toBeInTheDocument()
    expect(screen.getByText('Ver experimentos')).toBeInTheDocument()
    expect(screen.getByText('Metodologia')).toBeInTheDocument()
  })

  it('renderiza empty state quando o modelo não possui métricas definidas', async () => {
    vi.spyOn(modelService, 'active').mockResolvedValue({
      ...MOCK_MODEL_INFO,
      metrics: [],
    })
    renderizar()

    expect(await screen.findByText('Nenhuma métrica definida')).toBeInTheDocument()
    expect(
      screen.getByText('Este modelo ainda não publica métricas de desempenho.'),
    ).toBeInTheDocument()
  })

  it('renderiza mensagem de erro e permite tentar novamente', async () => {
    const activeSpy = vi
      .spyOn(modelService, 'active')
      .mockRejectedValueOnce(new Error('Falha ao carregar modelo'))
      .mockResolvedValueOnce(MOCK_MODEL_INFO)

    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    screen.getByRole('button', { name: /tentar novamente/i }).click()

    expect(await screen.findByText('Prophet Sazonal HPVISION')).toBeInTheDocument()
    expect(activeSpy).toHaveBeenCalledTimes(2)
  })
})
