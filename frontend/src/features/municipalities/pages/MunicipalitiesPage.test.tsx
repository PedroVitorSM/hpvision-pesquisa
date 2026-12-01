import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MunicipalitiesPage } from '@/features/municipalities/pages/MunicipalitiesPage'
import { municipalityService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { MunicipalitySummary } from '@/types/domain'

const ITENS: MunicipalitySummary[] = [
  {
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
  },
  {
    id: '3550308',
    name: 'São Paulo',
    uf: 'SP',
    ufName: 'São Paulo',
    region: 'Sudeste',
    coverage: 78.2,
    prediction: 79.5,
    trend: 'stable',
    risk: 'moderado',
    targetPopulation: 800000,
    updatedAt: '2026-10-01',
  },
]

function renderizar() {
  return renderRoutes([{ path: '/municipios', element: <MunicipalitiesPage /> }], '/municipios')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('MunicipalitiesPage', () => {
  it('renderiza os municípios na tabela e nos cartões móveis', async () => {
    vi.spyOn(municipalityService, 'list').mockResolvedValue({
      items: ITENS,
      total: 2,
      page: 1,
      pageSize: 20,
      source: 'PNI/RNDS',
      period: '2025',
    })
    renderizar()

    expect(await screen.findAllByText('Campinas')).toHaveLength(1) // a lista monta cartão OU tabela, nunca os dois
    expect(screen.getAllByText('São Paulo')).toHaveLength(1)
    expect(screen.getByText('Ordenar por')).toBeInTheDocument()
  })

  it('exibe estado vazio quando não há registros', async () => {
    vi.spyOn(municipalityService, 'list').mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      source: 'PNI/RNDS',
      period: '2025',
    })
    renderizar()

    expect(await screen.findByText('Nenhum município encontrado')).toBeInTheDocument()
    expect(
      screen.getByText('Não existem dados disponíveis para os filtros selecionados.'),
    ).toBeInTheDocument()
  })

  it('exibe mensagem de erro se a API falhar', async () => {
    vi.spyOn(municipalityService, 'list').mockRejectedValue(new Error('Falha no banco'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
