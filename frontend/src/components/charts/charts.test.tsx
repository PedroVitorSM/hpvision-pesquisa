import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { ComparisonChart } from '@/components/charts/ComparisonChart'
import { PredictionChart } from '@/components/charts/PredictionChart'
import { RiskDistributionChart } from '@/components/charts/RiskDistributionChart'
import { renderWithProviders } from '@/test/render'

const BASE = {
  title: 'Cobertura por ano',
  description: 'Série histórica',
  unit: '%',
  source: 'TabNet/PNI (DATASUS) · denominador IBGE',
  period: '2014–2025',
  legend: [{ label: 'Observada', color: 'var(--hpv-series-1)' }],
  ariaDescription: 'Gráfico de linha da cobertura',
}

describe('ChartFrame', () => {
  it('mostra título, legenda com unidade, fonte e período', () => {
    renderWithProviders(
      <ChartFrame {...BASE}>
        <div>desenho</div>
      </ChartFrame>,
    )
    expect(screen.getByRole('heading', { name: 'Cobertura por ano' })).toBeInTheDocument()
    expect(screen.getByText('Observada')).toBeInTheDocument()
    expect(screen.getByText('Unidade: %')).toBeInTheDocument()
    expect(screen.getByText('Período: 2014–2025')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Gráfico de linha da cobertura' })).toHaveTextContent(
      'desenho',
    )
    expect(
      screen.getByRole('button', { name: 'Abrir "Cobertura por ano" em tela cheia' }),
    ).toBeInTheDocument()
  })

  it('vazio troca o desenho pelo estado vazio e esconde a legenda', () => {
    renderWithProviders(
      <ChartFrame {...BASE} isEmpty>
        <div>desenho</div>
      </ChartFrame>,
    )
    expect(screen.getByText('Nenhum dado encontrado')).toBeInTheDocument()
    expect(screen.queryByText('Unidade: %')).not.toBeInTheDocument()
    expect(screen.queryByText('desenho')).not.toBeInTheDocument()
  })

  it('erro oferece tentar de novo', () => {
    renderWithProviders(
      <ChartFrame {...BASE} error onRetry={() => {}}>
        <div>desenho</div>
      </ChartFrame>,
    )
    expect(screen.getByText('Não foi possível carregar os dados.')).toBeInTheDocument()
  })
})

describe('gráficos', () => {
  it('CategoryBarChart lista as categorias sem medida', () => {
    renderWithProviders(
      <CategoryBarChart
        unit="percent"
        valueLabel="Cobertura"
        data={[
          { label: '9 a 14', value: 61 },
          { label: '15 a 19', value: null },
        ]}
      />,
    )
    expect(screen.getByText('Sem medida nesta base: 15 a 19.')).toBeInTheDocument()
  })

  it('CategoryBarChart sem nenhuma medida mostra o aviso de indisponível', () => {
    renderWithProviders(
      <CategoryBarChart
        unit="integer"
        valueLabel="Doses"
        data={[{ label: 'Feminino', value: null }]}
        indisponivel={{ title: 'Sem recorte por sexo', description: 'A base não separa por sexo.' }}
      />,
    )
    expect(screen.getByText('Sem recorte por sexo')).toBeInTheDocument()
  })

  it('os demais montam sem erro', () => {
    renderWithProviders(
      <>
        <RiskDistributionChart distribution={[{ level: 'baixo', municipalities: 10 }]} />
        <ComparisonChart entries={[{ key: '1', label: 'Campinas', value: 70, seriesIndex: 0 }]} />
        <PredictionChart
          points={[
            { year: 2024, value: 60, predicted: false },
            { year: 2025, value: 62, predicted: true },
          ]}
          target={80}
        />
      </>,
    )
    expect(document.body).toBeInTheDocument()
  })
})
