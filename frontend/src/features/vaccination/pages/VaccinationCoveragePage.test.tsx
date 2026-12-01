import { screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { distanciaDaMeta } from '@/features/vaccination/componentes/cobertura/ListaDeRecorte'
import { VaccinationCoveragePage } from '@/features/vaccination/pages/VaccinationCoveragePage'
import { coverageService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { CoverageOverviewComAviso } from '@/features/vaccination/hooks/useCoverageOverview'

const DADOS_COBERTURA: CoverageOverviewComAviso = {
  coverage: 76.9,
  target: 90.0,
  firstDose: 84.2,
  secondDose: 69.5,
  targetPopulation: 1250000,
  yearlyChange: 2.4,
  byAgeGroup: [
    { label: '9 a 14 anos', coverage: 76.9, target: 90.0, population: 1250000 },
    { label: '15 a 19 anos', coverage: 65.1, target: 90.0, population: 980000 },
  ],
  bySex: [
    { label: 'Feminino', coverage: 82.1, target: 90.0, population: 610000 },
    { label: 'Masculino', coverage: 71.8, target: 90.0, population: 640000 },
  ],
  byRegion: [
    { label: 'Grande São Paulo', coverage: 78.4, target: 90.0, population: 520000 },
    { label: 'Campinas', coverage: 75.2, target: 90.0, population: 210000 },
  ],
  history: [
    { year: 2023, value: 74.5, predicted: false },
    { year: 2024, value: 76.9, predicted: false },
  ],
  source: 'PNI/RNDS e TabNet',
  period: '2025',
}

function renderizar() {
  return renderRoutes(
    [{ path: '/cobertura-vacinal', element: <VaccinationCoveragePage /> }],
    '/cobertura-vacinal',
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('VaccinationCoveragePage', () => {
  it('renderiza os cartões de métricas principais', async () => {
    vi.spyOn(coverageService, 'overview').mockResolvedValue(DADOS_COBERTURA)
    renderizar()

    expect(await screen.findByText('Cobertura geral')).toBeInTheDocument()
    expect(screen.getByText('Meta')).toBeInTheDocument()
    expect(screen.getByText('Variação anual')).toBeInTheDocument()
    expect(screen.getByText('Primeira dose')).toBeInTheDocument()
    expect(screen.getByText('Segunda dose')).toBeInTheDocument()
    expect(screen.getByText('População-alvo')).toBeInTheDocument()
  })

  it('permite alternar abas de detalhamento', async () => {
    vi.spyOn(coverageService, 'overview').mockResolvedValue(DADOS_COBERTURA)
    renderizar()

    expect(await screen.findByText('Cobertura geral')).toBeInTheDocument()

    const abaIdade = screen.getByRole('tab', { name: 'Por idade' })
    fireEvent.keyDown(abaIdade, { key: 'Enter' })
    expect(await screen.findByText('Cobertura por faixa etária')).toBeInTheDocument()

    const abaSexo = screen.getByRole('tab', { name: 'Por sexo' })
    fireEvent.keyDown(abaSexo, { key: 'Enter' })
    expect(await screen.findByText('Divisão da população-alvo')).toBeInTheDocument()
  })

  it('mostra aviso amigável quando o recorte não tem dado nesta base', async () => {
    vi.spyOn(coverageService, 'overview').mockResolvedValue({
      ...DADOS_COBERTURA,
      aviso: 'Recorte sem registros confirmados na base pública.',
    } as any)
    renderizar()

    expect(await screen.findByText('Este recorte não tem dado nesta base')).toBeInTheDocument()
    expect(
      screen.getByText('Recorte sem registros confirmados na base pública.'),
    ).toBeInTheDocument()
  })

  it('exibe estado de erro e permite tentar novamente', async () => {
    vi.spyOn(coverageService, 'overview').mockRejectedValue(new Error('Falha de rede'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })

  it('distância da meta não inventa número sem um dos lados', () => {
    expect(distanciaDaMeta({ coverage: 76.9, target: 90 })).toBe('13,1 p.p.')
    expect(distanciaDaMeta({ coverage: 92, target: 90 })).toBe('Na meta')
    expect(distanciaDaMeta({ coverage: null, target: 90 })).toBeNull()
  })
})
