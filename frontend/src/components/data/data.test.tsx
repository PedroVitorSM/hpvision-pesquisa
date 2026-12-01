import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Cobertura } from '@/components/data/Cobertura'
import { MetricCard } from '@/components/data/MetricCard'
import { PainelDoMunicipio } from '@/components/data/PainelDoMunicipio'
import { Pictograma, coresPorSexo } from '@/components/data/Pictograma'
import { PredictionBadge } from '@/components/data/PredictionBadge'
import { PredictionCard } from '@/components/data/PredictionCard'
import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { renderRoutes, renderWithProviders } from '@/test/render'

describe('selos e tendência', () => {
  it('TrendIndicator diz o rótulo e a variação com sinal', () => {
    renderWithProviders(<TrendIndicator trend="down" delta={-1.5} />)
    expect(screen.getByText('Em queda')).toBeInTheDocument()
    expect(screen.getByText('−1,5 p.p.')).toBeInTheDocument()
  })

  it('TrendIndicator sem tendência mostra travessão', () => {
    renderWithProviders(<TrendIndicator trend={null} />)
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('RiskBadge sem nível não inventa classificação', () => {
    renderWithProviders(<RiskBadge level={null} />)
    expect(screen.getByText('Não classificado')).toBeInTheDocument()
  })

  it('RiskBadge mostra o rótulo do nível', () => {
    renderWithProviders(<RiskBadge level="critico" />)
    expect(screen.getByText('Crítico')).toBeInTheDocument()
  })

  it('PredictionBadge marca a estimativa', () => {
    renderWithProviders(<PredictionBadge />)
    expect(screen.getByText('Previsão')).toBeInTheDocument()
  })

  it('Cobertura acima de 100% ganha o aviso para leitor de tela', () => {
    renderWithProviders(<Cobertura value={104.2} />)
    expect(screen.getByText('— registro acima da população-alvo')).toBeInTheDocument()
  })

  it('Cobertura comum é só o número', () => {
    renderWithProviders(<Cobertura value={72.4} />)
    expect(screen.getByText('72,4%')).toBeInTheDocument()
  })
})

describe('cartões', () => {
  it('MetricCard com texto pronto e link para o detalhe', () => {
    renderRoutes(
      [
        {
          path: '/',
          element: <MetricCard title="Cobertura" value={50} rawValue="50,0%" href="/cobertura" />,
        },
      ],
      '/',
    )
    expect(screen.getByText('50,0%')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir detalhe de Cobertura' })).toHaveAttribute(
      'href',
      '/cobertura',
    )
  })

  it('MetricCard acima de 100% avisa o registro acima da população-alvo', () => {
    renderWithProviders(<MetricCard title="Cobertura" value={101} />)
    expect(screen.getByText('Registro acima da população-alvo')).toBeInTheDocument()
  })

  it('MetricCard com variação sem tendência mostra o rótulo da variação', () => {
    renderWithProviders(<MetricCard title="Doses" value={10} format="integer" delta={2} />)
    expect(screen.getByText('+2,0 p.p.')).toBeInTheDocument()
    expect(screen.getByText('em relação ao período anterior')).toBeInTheDocument()
  })

  it('PredictionCard sem previsão diz que os dados são insuficientes', () => {
    renderWithProviders(
      <PredictionCard
        scopeLabel="Brasil"
        horizonLabel="em 3 anos"
        predicted={null}
        current={61.2}
        delta={null}
      />,
    )
    expect(screen.getByText('Dados insuficientes')).toBeInTheDocument()
    expect(screen.getByText('61,2%')).toBeInTheDocument()
    expect(screen.getByText('Brasil · em 3 anos')).toBeInTheDocument()
  })

  it('PainelDoMunicipio fechado não desenha nada', () => {
    renderRoutes(
      [{ path: '/', element: <PainelDoMunicipio municipio={null} onOpenChange={() => {}} /> }],
      '/',
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Pictograma', () => {
  it('distribui sempre 20 figuras pelo maior resto', () => {
    const { container } = renderWithProviders(
      <Pictograma
        dados={[
          { label: 'Feminino', value: 1 },
          { label: 'Masculino', value: 2 },
        ]}
      />,
    )
    expect(container.querySelectorAll('[role="img"] svg')).toHaveLength(20)
    expect(screen.getByText('Feminino')).toBeInTheDocument()
  })

  it('sem total, diz que os dados são insuficientes', () => {
    renderWithProviders(<Pictograma dados={[{ label: 'Feminino', value: null }]} />)
    expect(screen.getByText('Dados insuficientes para a distribuição.')).toBeInTheDocument()
  })

  it('cores fixas por sexo', () => {
    expect(
      coresPorSexo([
        { label: 'Masculino', value: 1 },
        { label: 'feminino', value: 1 },
      ]),
    ).toEqual(['var(--hpv-series-1)', 'var(--hpv-series-5)'])
  })
})
