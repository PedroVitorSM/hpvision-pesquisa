import { screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { filtrarUnidades } from '@/features/units/hooks/useRede'
import { HealthUnitsPage } from '@/features/units/pages/HealthUnitsPage'
import { healthUnitService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { HealthUnitOverview } from '@/types/domain'

const MOCK_UNIDADES: HealthUnitOverview = {
  updatedAt: '2026-10-01',
  active: 45,
  withoutRecords: 5,
  dosesInPeriod: 125000,
  source: 'CNES / PNI',
  period: '2024',
  units: [
    {
      id: 'cnes-1',
      name: 'UBS Vila Mariana',
      municipalityId: '3550308',
      municipalityLabel: 'São Paulo (SP)',
      kind: 'ubs',
      kindLabel: 'Centro de Saúde / Unidade Básica',
      nature: 'Administração Pública',
      dosesInPeriod: 4500,
      peopleInPeriod: 3800,
      lastYear: 2025,
      status: 'ativa',
    },
    {
      id: 'cnes-2',
      name: 'Posto Central Campinas',
      municipalityId: '3509502',
      municipalityLabel: 'Campinas (SP)',
      kind: 'posto',
      kindLabel: 'Posto de Saúde',
      nature: 'Administração Pública',
      dosesInPeriod: 0,
      peopleInPeriod: 0,
      lastYear: 2024,
      status: 'sem-registro',
    },
  ],
}

function renderizar() {
  return renderRoutes([{ path: '/unidades', element: <HealthUnitsPage /> }], '/unidades')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('HealthUnitsPage', () => {
  it('renderiza os KPIs, campo de busca e lista de unidades de saúde', async () => {
    vi.spyOn(healthUnitService, 'overview').mockResolvedValue(MOCK_UNIDADES)
    renderizar()

    expect(await screen.findByText('Pontos de vacinação')).toBeInTheDocument()
    expect(screen.getByText('Unidades ativas')).toBeInTheDocument()
    expect(screen.getByText('Sem registro há 30 dias')).toBeInTheDocument()
    expect(screen.getByText('Doses aplicadas no período')).toBeInTheDocument()

    // Itens na tabela
    expect(screen.getByText('UBS Vila Mariana')).toBeInTheDocument()
    expect(screen.getByText('Posto Central Campinas')).toBeInTheDocument()
  })

  it('permite buscar unidades por texto', async () => {
    vi.spyOn(healthUnitService, 'overview').mockResolvedValue(MOCK_UNIDADES)
    renderizar()

    expect(await screen.findByText('Pontos de vacinação')).toBeInTheDocument()

    const inputBusca = screen.getByPlaceholderText('Buscar unidade ou município…')
    fireEvent.change(inputBusca, { target: { value: 'Mariana' } })

    expect(screen.getByText('UBS Vila Mariana')).toBeInTheDocument()
    expect(screen.queryByText('Posto Central Campinas')).not.toBeInTheDocument()
  })

  it('exibe estado de erro e botão de nova tentativa', async () => {
    vi.spyOn(healthUnitService, 'overview').mockRejectedValue(new Error('Falha de rede'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })

  it('filtra por situação e por termo ao mesmo tempo', () => {
    expect(filtrarUnidades(MOCK_UNIDADES.units, 'sem-registro', '').map((u) => u.id)).toEqual([
      'cnes-2',
    ])
    expect(filtrarUnidades(MOCK_UNIDADES.units, 'todas', 'são paulo').map((u) => u.id)).toEqual([
      'cnes-1',
    ])
    expect(filtrarUnidades(MOCK_UNIDADES.units, 'ativa', 'campinas')).toEqual([])
  })
})
