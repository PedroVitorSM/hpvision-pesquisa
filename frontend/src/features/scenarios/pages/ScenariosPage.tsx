import { useQuery } from '@tanstack/react-query'
import { GitBranch } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { seriesToken } from '@/constants/chartColors'
import {
  AnoAAno,
  CENARIOS,
  ChegadaDosCenarios,
  CurvasDosCenarios,
} from '@/features/scenarios/componentes/cenarios/Cenarios'
import { scenarioService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { formatPercent } from '@/utils/format'
import { descricaoDoVazio } from '@/utils/vazio'

/** Cenários: o aviso de que tudo é projeção, onde cada cenário chega, as curvas e a tabela ano a ano. */
export function ScenariosPage() {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.scenarios(),
    queryFn: () => scenarioService.overview(),
  })
  const ultimo = data?.series.at(-1) ?? null

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Cenários de projeção de cobertura',
    snapshot: { partida: data?.baselineCoverage ?? null, horizonte: ultimo?.year ?? null },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Cenários"
        description="Como a cobertura evolui sob diferentes intensidades de campanha."
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending || !data ? (
        <LoadingSkeletons kpis={3} chart chartHeight={260} tableRows={4} tableColumns={4} />
      ) : data.series.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="Nenhum cenário disponível"
          description={descricaoDoVazio(
            data.source,
            'Não há projeções calculadas para os filtros aplicados.',
          )}
        />
      ) : (
        <>
          <section
            role="note"
            className="border-border/70 bg-surface shadow-card-alt rounded-2xl border border-dashed p-4"
          >
            <p className="text-foreground flex flex-wrap items-center gap-2 text-sm font-semibold">
              <span className="border-border rounded-full border border-dashed px-2 py-0.5 text-[11px] tracking-wide uppercase">
                Previsão
              </span>
              Nenhum valor desta tela é observação.
            </p>
            <p className="text-foreground-secondary mt-1.5 text-sm text-pretty">
              As três curvas são projeções a partir de {formatPercent(data.baselineCoverage)} de
              cobertura observada em {data.baselineYear}. Elas descrevem o que aconteceria sob cada
              conjunto de premissas — não o que vai acontecer.
            </p>
          </section>

          <ChegadaDosCenarios
            premissas={data.assumptions}
            serie={data.series}
            meta={data.referenceCoverage}
          />

          <ChartFrame
            title="Projeção por cenário"
            description="Três intensidades de campanha a partir do último ano observado. Todas as séries são estimativas."
            unit="% da população-alvo"
            source={data.source ?? 'Fonte não informada'}
            sourceUrl={data.sourceUrl}
            period={`${data.baselineYear ?? 'sem ano'} (observado) → ${ultimo?.year ?? ''} (projetado)`}
            legend={CENARIOS.map((c) => ({
              label: `Cenário ${c.rotulo.toLowerCase()}`,
              color: seriesToken(c.cor),
              shape: 'line' as const,
              dashed: true,
            }))}
            ariaDescription="Gráfico de linhas tracejadas com a cobertura projetada em três cenários de campanha até o fim do horizonte."
            height={260}
          >
            <CurvasDosCenarios serie={data.series} meta={data.referenceCoverage} />
          </ChartFrame>

          <AnoAAno serie={data.series} meta={data.referenceCoverage} />
        </>
      )}

      <RodapeDaFonte
        indicador="cenarios"
        source={data?.source}
        sourceUrl={data?.sourceUrl}
        period={data?.period}
      />
    </div>
  )
}

export default ScenariosPage
