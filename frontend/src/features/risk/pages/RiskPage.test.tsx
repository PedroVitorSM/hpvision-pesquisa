import { screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RiskPage } from '@/features/risk/pages/RiskPage'
import { riskService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { MunicipalitySummary, RiskDistribution } from '@/types/domain'

const MOCK_DISTRIBUICAO: RiskDistribution[] = [
  { level: 'baixo', municipalities: 120 },
  { level: 'moderado', municipalities: 180 },
  { level: 'elevado', municipalities: 80 },
  { level: 'critico', municipalities: 20 },
]

const MOCK_RANKING: MunicipalitySummary[] = [
  {
    id: '3550308',
    name: 'São Paulo',
    uf: 'SP',
    ufName: 'São Paulo',
    region: 'Sudeste',
    coverage: 68.4,
    prediction: 71.2,
    trend: 'stable',
    risk: 'critico',
    targetPopulation: 12000000,
    updatedAt: '2026-10-01',
  },
  {
    id: '3509502',
    name: 'Campinas',
    uf: 'SP',
    ufName: 'São Paulo',
    region: 'Sudeste',
    coverage: 75.1,
    prediction: 79.0,
    trend: 'up',
    risk: 'elevado',
    targetPopulation: 1200000,
    updatedAt: '2026-10-01',
  },
]

function renderizar() {
  return renderRoutes([{ path: '/risco', element: <RiskPage /> }], '/risco')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('RiskPage', () => {
  it('renderiza os cartões de nível de risco, ranking e detalhes do território selecionado', async () => {
    vi.spyOn(riskService, 'distribution').mockResolvedValue({
      distribution: MOCK_DISTRIBUICAO,
      ranking: MOCK_RANKING,
      source: 'PNI/RNDS e TabNet',
      period: '2025',
    })
    renderizar()

    expect(await screen.findByText('Distribuição por risco')).toBeInTheDocument()
    expect(
      await screen.findByText(/Faltam 21,6 pontos percentuais para os 90%/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ranking de risco')).toBeInTheDocument()
    expect(screen.getByText('Risco baixo')).toBeInTheDocument()
    expect(screen.getByText('Risco moderado')).toBeInTheDocument()
    expect(screen.getByText('Risco elevado')).toBeInTheDocument()
    expect(screen.getByText('Risco crítico')).toBeInTheDocument()

    // O primeiro município do ranking (São Paulo) deve estar ativo nos detalhes
    expect(
      screen.getByText('Por que este território recebeu esta classificação?'),
    ).toBeInTheDocument()
    expect(screen.getByText(/Faltam 21,6 pontos percentuais para os 90%/)).toBeInTheDocument()
  })

  it('permite selecionar outro município da tabela para atualizar a justificativa', async () => {
    vi.spyOn(riskService, 'distribution').mockResolvedValue({
      distribution: MOCK_DISTRIBUICAO,
      ranking: MOCK_RANKING,
      source: 'PNI/RNDS e TabNet',
      period: '2025',
    })
    renderizar()

    expect(await screen.findByText('Ranking de risco')).toBeInTheDocument()

    // Clica no item de Campinas
    const campinasItem = await screen.findByText('Campinas')
    fireEvent.click(campinasItem)

    // Verifica que agora a justificativa mostra a cobertura de Campinas
    expect(
      await screen.findByText(/Faltam 14,9 pontos percentuais para os 90%/),
    ).toBeInTheDocument()
  })

  it('exibe estado de erro ao falhar carregamento e permite nova tentativa', async () => {
    vi.spyOn(riskService, 'distribution').mockRejectedValue(new Error('Erro no servidor'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
