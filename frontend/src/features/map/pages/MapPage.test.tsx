import { screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ordenarLinhas } from '@/features/map/componentes/mapa/ListaDoTerritorio'
import { MapPage } from '@/features/map/pages/MapPage'
import { mapService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { MapFeatureValue } from '@/types/domain'

const ITENS_MAPA: MapFeatureValue[] = [
  {
    name: 'Campinas',
    uf: 'SP',
    value: 81.4,
    coverage: 81.4,
    prediction: 83.0,
    targetPopulation: 65000,
    trend: 'up',
    risk: 'baixo',
    municipalityId: '3509502',
  },
  {
    name: 'São Paulo',
    uf: 'SP',
    value: 78.2,
    coverage: 78.2,
    prediction: 79.5,
    targetPopulation: 800000,
    trend: 'stable',
    risk: 'moderado',
    municipalityId: '3550308',
  },
]

function renderizar() {
  return renderRoutes([{ path: '/mapa', element: <MapPage /> }], '/mapa')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('MapPage', () => {
  it('renderiza o mapa com as abas de indicadores e a tabela', async () => {
    vi.spyOn(mapService, 'values').mockResolvedValue({
      items: ITENS_MAPA,
      thresholds: [50, 65, 75, 85],
      source: 'TabNet/PNI',
      period: '2025',
    })
    renderizar()

    expect(await screen.findByRole('tab', { name: 'Cobertura atual' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'População-alvo' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Faltam vacinar' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Faltam por mil' })).toBeInTheDocument()

    // No nível Brasil a lista são os estados (e não 5.571 municípios), e a legenda fica sob o mapa.
    expect(await screen.findByText('Cobertura atual por estado')).toBeInTheDocument()
    expect(screen.getByText(/Ranking dos estados/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: /Legenda — Cobertura atual/ })).toBeInTheDocument()
  })

  it('nunca deixa o painel vazio: mostra o resumo do recorte e os territórios que pedem atenção', async () => {
    vi.spyOn(mapService, 'values').mockResolvedValue({
      items: ITENS_MAPA,
      thresholds: [50, 65, 75, 85],
      source: 'TabNet/PNI',
      period: '2025',
    })
    renderizar()

    expect(await screen.findByLabelText('Resumo — Brasil')).toBeInTheDocument()
    expect(screen.getByLabelText('Destaques — Brasil')).toBeInTheDocument()
    expect(screen.getByText(/Cobertura média/)).toBeInTheDocument()
    expect(await screen.findByText(/Mais atenção · estados/)).toBeInTheDocument()
    expect(screen.queryByText('Nenhum território selecionado')).toBeNull()
  })

  it('permite alternar para o indicador População-alvo', async () => {
    vi.spyOn(mapService, 'values').mockResolvedValue({
      items: ITENS_MAPA,
      thresholds: [10000, 25000, 50000, 100000],
      source: 'TabNet/PNI',
      period: '2025',
    })
    renderizar()

    const abaPop = await screen.findByRole('tab', { name: 'População-alvo' })
    fireEvent.click(abaPop)
    expect(abaPop).toHaveAttribute('aria-selected', 'true')
  })

  it('exibe estado de erro e botão de tentar novamente', async () => {
    vi.spyOn(mapService, 'values').mockRejectedValue(new Error('Erro na malha'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })

  it('ordena por valor com quem não tem dado sempre no fim', () => {
    const semDado = { ...ITENS_MAPA[0]!, name: 'Arujá', municipalityId: 'x', value: null }
    expect(ordenarLinhas([semDado, ...ITENS_MAPA], 'maior').map((l) => l.name)).toEqual([
      'Campinas',
      'São Paulo',
      'Arujá',
    ])
    expect(ordenarLinhas([semDado, ...ITENS_MAPA], 'menor').map((l) => l.name)).toEqual([
      'São Paulo',
      'Campinas',
      'Arujá',
    ])
  })
})
