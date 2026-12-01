import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LegendaDoMapa } from '@/components/map/LegendaDoMapa'
import { somarPorEstado } from '@/features/map/agregacao'
import { renderWithProviders } from '@/test/render'

import type { MapFeatureValue } from '@/types/domain'

function municipio(
  uf: string,
  value: number | null,
  targetPopulation: number | null,
): MapFeatureValue {
  return {
    municipalityId: `${uf}-${value}`,
    name: 'x',
    uf,
    value,
    risk: null,
    trend: null,
    coverage: null,
    prediction: null,
    targetPopulation,
  }
}

describe('somarPorEstado', () => {
  const itens = [
    municipio('SP', 50, 100),
    municipio('SP', 80, 300),
    municipio('SP', null, 50),
    municipio('AC', null, 10),
  ]

  it('percentual vira média ponderada pela população-alvo', () => {
    const sp = somarPorEstado(itens, 'cobertura-atual').find((uf) => uf.id === '35')
    expect(sp?.value).toBe(72.5)
    expect(sp?.detail?.[0]).toEqual({ label: 'Municípios medidos', value: '2 de 3' })
  })

  it('contagem de pessoas soma', () => {
    expect(somarPorEstado(itens, 'lacuna').find((uf) => uf.id === '35')?.value).toBe(130)
  })

  it('estado sem município medido fica sem valor, e todas as 27 UFs aparecem', () => {
    const todas = somarPorEstado(itens, 'cobertura-atual')
    expect(todas).toHaveLength(27)
    expect(todas.find((uf) => uf.id === '12')?.value).toBeNull()
  })
})

describe('LegendaDoMapa', () => {
  it('lista as faixas com os intervalos e o "Sem dados" à parte', () => {
    renderWithProviders(
      <LegendaDoMapa
        title="Cobertura"
        thresholds={[40, 60, 80, 95]}
        formatThreshold={(valor) => `${valor}%`}
      />,
    )
    expect(screen.getByText('abaixo de 40%')).toBeInTheDocument()
    expect(screen.getByText('60% a 80%')).toBeInTheDocument()
    expect(screen.getByText('95% ou mais')).toBeInTheDocument()
    expect(screen.getByText('Sem dados')).toBeInTheDocument()
  })
})
