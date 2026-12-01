import { useRegisterPageContext } from '@/app/PageContextProvider'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { PageHeader } from '@/components/layout/PageHeader'
import { Detalhamento } from '@/features/vaccination/componentes/cobertura/Detalhamento'
import { ResumoDaCobertura } from '@/features/vaccination/componentes/cobertura/ResumoDaCobertura'
import { useCoverageOverview } from '@/features/vaccination/hooks/useCoverageOverview'

/**
 * Cobertura Vacinal: filtros, aviso quando o recorte não tem dado, o resumo
 * (cobertura contra meta, doses, variação, população) e o detalhamento em abas.
 */
export function VaccinationCoveragePage() {
  const { data: dados, isPending, isError, error, refetch } = useCoverageOverview()

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Cobertura vacinal consolidada',
    snapshot: dados
      ? {
          cobertura: dados.coverage,
          primeiraDose: dados.firstDose,
          segundaDose: dados.secondDose,
          meta: dados.target,
        }
      : undefined,
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Cobertura Vacinal"
        description="Cobertura por dose, faixa etária, sexo e território, com a série histórica observada."
      />
      <GlobalFilters />

      {dados?.aviso ? (
        <div
          role="status"
          className="bg-tint-warning text-tint-warning-fg flex flex-col gap-1 rounded-2xl px-4 py-3 text-sm"
        >
          <strong className="font-semibold">Este recorte não tem dado nesta base</strong>
          <span>{dados.aviso}</span>
        </div>
      ) : null}

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <ResumoDaCobertura
            dados={dados}
            carregando={isPending}
            periodo={dados?.period ?? 'Sem período'}
          />
          <Detalhamento dados={dados} carregando={isPending} />
        </>
      )}

      <RodapeDaFonte
        indicador="cobertura-resumo"
        source={dados?.source}
        sourceUrl={dados?.sourceUrl ?? undefined}
        period={dados?.period}
      />
    </div>
  )
}
