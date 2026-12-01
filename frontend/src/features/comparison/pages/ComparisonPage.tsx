import { GitCompare } from 'lucide-react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { ComparisonChart } from '@/components/charts/ComparisonChart'
import { PredictionChart } from '@/components/charts/PredictionChart'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { COVERAGE_TOKEN, seriesToken } from '@/constants/chartColors'
import {
  CartoesDoConfronto,
  TabelaDoConfronto,
} from '@/features/comparison/componentes/confronto/Confronto'
import { Escolhidos } from '@/features/comparison/componentes/confronto/Escolhidos'
import { LIMITE_MUNICIPIOS, useComparacao } from '@/features/comparison/hooks/useComparacao'

/** Comparações: até 5 municípios lado a lado — cartões, cobertura, a série (com um só) e a tabela de indicadores. */
export function ComparisonPage() {
  const c = useComparacao()
  const { municipios } = c
  const fonte = municipios[0]?.source ?? 'Registros de imunização'

  return (
    <div className="hpv-page">
      <PageHeader
        title="Comparações"
        description={`Confronte até ${LIMITE_MUNICIPIOS} municípios lado a lado. A cor de cada território acompanha ele, não a posição no ranking.`}
        actions={
          municipios.length >= 2 ? (
            <AIAnalysisButton
              variant="inline"
              context={{
                kind: 'comparacao',
                label: `Comparação entre ${municipios.map((m) => m.name).join(', ')}`,
                snapshot: {
                  municipios: municipios.map((m) => ({
                    nome: m.name,
                    cobertura: m.coverage,
                    predicao: m.prediction,
                    risco: m.risk,
                  })),
                },
              }}
            />
          ) : null
        }
      />

      <Escolhidos c={c} />

      {c.sugerido ? (
        <p className="text-foreground-muted text-small" role="status">
          Começamos pelos três municípios de menor cobertura do recorte. Troque ou adicione os que
          quiser.
        </p>
      ) : null}

      {c.ids.length === 0 ? (
        <EmptyState
          icon={GitCompare}
          title="Nenhum município selecionado"
          description={`Escolha até ${LIMITE_MUNICIPIOS} territórios para comparar cobertura, predição, histórico e risco.`}
        />
      ) : c.carregando ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {c.ids.map((id) => (
            <Skeleton key={id} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          {c.falhas > 0 ? (
            <ErrorState
              compact
              error={c.erro}
              title={`Não foi possível carregar ${c.falhas === 1 ? 'um dos municípios' : `${c.falhas} municípios`}.`}
              onRetry={c.tentarDeNovo}
            />
          ) : null}

          {municipios.length ? (
            <>
              <CartoesDoConfronto municipios={municipios} corDe={c.corDe} />

              <ChartFrame
                title="Cobertura"
                description="Cobertura observada de cada território selecionado."
                unit="% da população-alvo"
                source={fonte}
                period={c.periodo}
                legend={municipios.map((m) => ({
                  label: m.name,
                  color: seriesToken(c.corDe(m.id)),
                  shape: 'bar' as const,
                }))}
                ariaDescription="Gráfico de barras comparando a cobertura vacinal dos municípios selecionados."
                height={Math.max(180, municipios.length * 52)}
              >
                <ComparisonChart
                  entries={municipios.map((m) => ({
                    key: m.id,
                    label: m.name,
                    value: m.coverage,
                    seriesIndex: c.corDe(m.id),
                  }))}
                />
              </ChartFrame>

              {municipios.length === 1 && municipios[0] ? (
                <ChartFrame
                  title="Evolução histórica"
                  description="Série observada e estimativa do município selecionado."
                  unit="% da população-alvo"
                  source={fonte}
                  period={c.periodo}
                  legend={[
                    { label: 'Observado', color: COVERAGE_TOKEN },
                    { label: 'Previsto', color: COVERAGE_TOKEN, dashed: true },
                  ]}
                  ariaDescription="Gráfico de linha com a série observada e a previsão do município."
                  height={280}
                >
                  <PredictionChart points={municipios[0].predictionSeries} />
                </ChartFrame>
              ) : null}

              <TabelaDoConfronto municipios={municipios} />
            </>
          ) : null}
        </>
      )}
    </div>
  )
}
