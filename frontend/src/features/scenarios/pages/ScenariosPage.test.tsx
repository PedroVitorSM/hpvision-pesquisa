import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { anoQueAtinge } from '@/features/scenarios/componentes/cenarios/Cenarios'
import { ScenariosPage } from '@/features/scenarios/pages/ScenariosPage'
import { scenarioService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { ScenarioOverview } from '@/types/domain'

const MOCK_SCENARIOS: ScenarioOverview = {
  baselineCoverage: 76.9,
  baselineYear: 2024,
  referenceCoverage: 90.0,
  series: [
    { year: 2025, base: 77.2, moderado: 79.5, intensivo: 82.0 },
    { year: 2026, base: 77.5, moderado: 82.1, intensivo: 86.4 },
    { year: 2027, base: 77.8, moderado: 84.8, intensivo: 90.2 },
  ],
  assumptions: [
    {
      id: 'base',
      label: 'Base',
      description: 'Manutenção da tendência atual sem intervenções adicionais.',
    },
    {
      id: 'moderado',
      label: 'Moderado',
      description: 'Campanhas escolares regulares e ampliação de horários.',
    },
    {
      id: 'intensivo',
      label: 'Intensivo',
      description: 'Busca ativa abrangente e vacinação extramuros obrigatória.',
    },
  ],
  source: 'Modelo Preditivo HPV-BR',
  period: '2025 – 2027',
  updatedAt: '2025-01-15',
}

function renderizar() {
  return renderRoutes([{ path: '/cenarios', element: <ScenariosPage /> }], '/cenarios')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('ScenariosPage', () => {
  it('renderiza os cenários projetados, premissas e tabela', async () => {
    vi.spyOn(scenarioService, 'overview').mockResolvedValue(MOCK_SCENARIOS)
    renderizar()

    expect(await screen.findByText('Nenhum valor desta tela é observação.')).toBeInTheDocument()
    expect(screen.getByText('Projeção por cenário')).toBeInTheDocument()
    expect(screen.getByText('Cenário Base')).toBeInTheDocument()
    expect(screen.getByText('Cenário Moderado')).toBeInTheDocument()
    expect(screen.getByText('Cenário Intensivo')).toBeInTheDocument()
    expect(screen.getByText('Cobertura projetada por ano')).toBeInTheDocument()
  })

  it('exibe estado de erro ao falhar carregamento e botão para tentar novamente', async () => {
    vi.spyOn(scenarioService, 'overview').mockRejectedValue(new Error('Erro no servidor'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })

  it('diz em que ano cada cenário alcança a meta, ou que não alcança', () => {
    expect(anoQueAtinge(MOCK_SCENARIOS.series, 'intensivo', 90)).toBe(2027)
    expect(anoQueAtinge(MOCK_SCENARIOS.series, 'base', 90)).toBeNull()
  })
})
