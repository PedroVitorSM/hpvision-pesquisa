import { useState } from 'react'
import { FlaskConical } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { useExperiments } from '@/features/models/api'
import { LinhaDoTempo } from '@/features/models/componentes/experimentos/LinhaDoTempo'
import { PainelDaExecucao } from '@/features/models/componentes/experimentos/PainelDaExecucao'

import type { Experiment } from '@/types/operations'

/** Experimentos: as execuções do modelo numa linha do tempo e o painel de cada uma. */
export function ExperimentsPage() {
  const { data, isPending, isError, error, refetch } = useExperiments()
  const [aberta, setAberta] = useState<Experiment | null>(null)

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Experimentos do modelo',
    snapshot: { execucoes: data?.length ?? null },
  })

  const concluidas = data?.filter((e) => e.status === 'concluido').length ?? 0

  return (
    <div className="hpv-page">
      <PageHeader
        title="Experimentos"
        description="Execuções registradas do modelo: versão, dataset utilizado, situação e resultados."
        meta={
          data?.length ? (
            <p className="text-small text-foreground-secondary">
              {data.length} {data.length === 1 ? 'execução' : 'execuções'} · {concluidas} sem falha
            </p>
          ) : null
        }
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending || !data ? (
        <LoadingSkeletons kpis={0} tableRows={4} tableColumns={3} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title="Nenhum experimento registrado"
          description="Ainda não há execuções de treinamento registradas nesta instalação."
        />
      ) : (
        <LinhaDoTempo execucoes={data} onAbrir={setAberta} />
      )}

      <PainelDaExecucao execucao={aberta} onFechar={() => setAberta(null)} />
    </div>
  )
}
