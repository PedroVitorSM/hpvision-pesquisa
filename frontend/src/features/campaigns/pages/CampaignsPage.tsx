import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarRange } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  FichaDaCampanha,
  GrupoDaAgenda,
  ORDEM,
} from '@/features/campaigns/componentes/agenda/Agenda'
import { campaignService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

import type { Campaign } from '@/types/domain'

/** Campanhas como agenda: o que acontece agora, o que está planejado e o que já acabou, cada uma com a sua ficha. */
export function CampaignsPage() {
  const [selecionada, setSelecionada] = useState<Campaign | null>(null)
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.campaigns(),
    queryFn: () => campaignService.list(),
  })
  const itens = data?.items ?? []

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Campanhas de vacinação',
    snapshot: { total: data?.items.length ?? null },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Campanhas"
        description="Ações de vacinação por município, período e local de atendimento."
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <LoadingSkeletons kpis={0} tableRows={4} tableColumns={2} />
      ) : itens.length ? (
        ORDEM.map((status) => {
          const doGrupo = itens
            .filter((c) => c.status === status)
            .sort((a, b) =>
              status === 'encerrada'
                ? b.startsAt.localeCompare(a.startsAt)
                : a.startsAt.localeCompare(b.startsAt),
            )
          return doGrupo.length ? (
            <GrupoDaAgenda
              key={status}
              status={status}
              campanhas={doGrupo}
              onAbrir={setSelecionada}
            />
          ) : null
        })
      ) : (
        <EmptyState
          icon={CalendarRange}
          title="Nenhuma campanha registrada"
          description="Não há campanhas de vacinação cadastradas no período."
        />
      )}

      <FichaDaCampanha campanha={selecionada} onFechar={() => setSelecionada(null)} />
      <RodapeDaFonte
        indicador="campanhas"
        source={data?.source}
        sourceUrl={data?.sourceUrl}
        period={data?.period}
      />
    </div>
  )
}
