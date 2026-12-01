import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ScanSearch } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { Numeros } from '@/components/data/Numeros'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { AcoesDeDados } from '@/components/layout/AcoesDeDados'
import {
  FichaDaOcorrencia,
  ListaDeOcorrencias,
} from '@/features/anomalies/componentes/ocorrencias/Ocorrencias'
import { anomalyService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { cn } from '@/utils/cn'
import { formatInteger } from '@/utils/format'
import { descricaoDoVazio } from '@/utils/vazio'

import type { Anomaly } from '@/types/domain'

type Filtro = 'todas' | Anomaly['status']
const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'aberta', rotulo: 'Abertas' },
  { id: 'em-analise', rotulo: 'Em análise' },
  { id: 'resolvida', rotulo: 'Resolvidas' },
]

/** Anomalias: os três números, as ocorrências por situação e a ficha de cada uma. */
export function AnomaliesPage() {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.anomalies(),
    queryFn: () => anomalyService.overview(),
  })
  const [situacao, setSituacao] = useState<Filtro>('todas')
  const [selecionada, setSelecionada] = useState<Anomaly | null>(null)
  const todas = data?.anomalies ?? []
  const visiveis = todas.filter((a) => situacao === 'todas' || a.status === situacao)

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Anomalias nos registros',
    snapshot: { abertas: data?.open ?? null, criticas: data?.critical ?? null },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Anomalias"
        description="Registros atípicos que pedem conferência antes de virarem leitura epidemiológica."
        actions={
          <AcoesDeDados conjunto="anomalias" desabilitado={visiveis.length === 0} />
        }
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending || !data ? (
        <LoadingSkeletons kpis={3} tableRows={6} tableColumns={3} />
      ) : todas.length === 0 ? (
        <EmptyState
          icon={ScanSearch}
          title={data.source ? 'Sem detecção para este recorte' : 'Nenhuma anomalia detectada'}
          description={descricaoDoVazio(
            data.source,
            'Os registros do período não apresentaram padrões atípicos.',
          )}
        />
      ) : (
        <>
          <Numeros
            className="lg:grid-cols-3 [&>div:first-child]:col-span-2 lg:[&>div:first-child]:col-span-1"
            itens={[
              {
                rotulo: 'Anomalias abertas',
                valor: formatInteger(data.open),
                ajuda: 'Casos ainda não conferidos por uma pessoa.',
              },
              {
                rotulo: 'Severidade crítica',
                valor: formatInteger(data.critical),
                ajuda: 'Casos com potencial de distorcer o indicador do município inteiro.',
              },
              {
                rotulo: 'Resolvidas no mês',
                valor: formatInteger(data.resolvedThisMonth),
                ajuda: 'Casos conferidos e encerrados no período.',
              },
            ]}
          />

          <section aria-labelledby="ocorrencias-titulo" className="space-y-3">
            <h2 id="ocorrencias-titulo" className="text-foreground text-lg font-semibold">
              Ocorrências
            </h2>
            <div
              role="group"
              aria-label="Situação"
              className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
            >
              {FILTROS.filter(
                (f) =>
                  f.id === 'todas' ||
                  f.id === situacao ||
                  todas.some((a) => a.status === f.id),
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSituacao(f.id)}
                  aria-pressed={situacao === f.id}
                  className={cn(
                    'focus-visible:ring-ring flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none sm:min-h-9 sm:justify-start',
                    situacao === f.id
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-surface text-foreground hover:bg-surface-alt',
                  )}
                >
                  {f.rotulo}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'min-w-7 rounded-full px-1.5 py-px text-center text-[11px] leading-4 font-semibold tabular-nums',
                      situacao === f.id ? 'bg-background/20' : 'bg-surface-sunken text-foreground-muted',
                    )}
                  >
                    {formatInteger(
                      f.id === 'todas' ? todas.length : todas.filter((a) => a.status === f.id).length,
                    )}
                  </span>
                </button>
              ))}
            </div>
            {visiveis.length === 0 ? (
              <EmptyState
                icon={ScanSearch}
                title="Nenhuma ocorrência nesta situação"
                description="Escolha outro filtro para ver os demais registros."
              />
            ) : (
              <ListaDeOcorrencias key={situacao} ocorrencias={visiveis} onAbrir={setSelecionada} />
            )}
          </section>
        </>
      )}

      <FichaDaOcorrencia anomalia={selecionada} onFechar={() => setSelecionada(null)} />
      <RodapeDaFonte
        indicador="anomalias"
        source={data?.source}
        sourceUrl={data?.sourceUrl}
        period={data?.period}
      />
    </div>
  )
}

export default AnomaliesPage
