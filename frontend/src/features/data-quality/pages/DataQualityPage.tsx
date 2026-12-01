import { useRegisterPageContext } from '@/app/PageContextProvider'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { useDataQuality, useMargemDeErro } from '@/features/data-quality/api'
import {
  NotaDeMargem,
  SerieDeValidos,
} from '@/features/data-quality/componentes/qualidade/MargemESerie'
import { ProblemasPorBase } from '@/features/data-quality/componentes/qualidade/ProblemasPorBase'
import { SaudeDaBase } from '@/features/data-quality/componentes/qualidade/SaudeDaBase'
import { formatDateTime, formatInteger } from '@/utils/format'

/**
 * Qualidade dos Dados: a saúde da base numa faixa, a margem de erro declarada
 * ao lado da série de válidos e os problemas agrupados por base de origem.
 */
export function DataQualityPage() {
  const { data, isPending, isError, error, refetch } = useDataQuality()
  const { data: margem } = useMargemDeErro()

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Qualidade dos dados',
    snapshot: data
      ? { validos: data.valid, ausentes: data.missing, duplicados: data.duplicated }
      : undefined,
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Qualidade dos Dados"
        description="Registros válidos, ausentes, duplicados, inconsistentes e rejeitados nas bases que alimentam a análise."
        meta={
          data ? (
            <p className="text-small text-foreground-secondary">
              Última verificação em{' '}
              <span className="text-foreground font-medium">{formatDateTime(data.updatedAt)}</span>{' '}
              · {formatInteger(data.total)} registros avaliados
            </p>
          ) : null
        }
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <SaudeDaBase dados={data} carregando={isPending} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            {margem ? (
              <NotaDeMargem municipal={margem.municipal_pp} motivo={margem.motivo} />
            ) : (
              <div className="border-border rounded-2xl border border-dashed" aria-hidden="true" />
            )}
            <SerieDeValidos dados={data} carregando={isPending} />
          </div>
          <ProblemasPorBase problemas={data?.issues ?? []} carregando={isPending} />
        </>
      )}
    </div>
  )
}
