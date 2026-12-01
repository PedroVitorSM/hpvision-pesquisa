import { useState } from 'react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { PageHeader } from '@/components/layout/PageHeader'
import { EscalaDeRisco } from '@/features/risk/componentes/risco/EscalaDeRisco'
import {
  JustificativaDoRisco,
  RankingDeRisco,
} from '@/features/risk/componentes/risco/RankingEJustificativa'
import { useRiskDistribution } from '@/features/risk/hooks/useRiskDistribution'
import { useMediaQuery } from '@/hooks/useIsMobile'

import type { MunicipalitySummary, RiskLevel } from '@/types/domain'

/**
 * Análise de Risco: a escala com quantos municípios em cada nível, o ranking e
 * a justificativa do escolhido. No celular a justificativa vem primeiro (é a
 * resposta) e escolher no ranking leva de volta até ela.
 */
export function RiskPage() {
  const { data: dados, isPending, isError, error, refetch } = useRiskDistribution()
  const [selecionado, setSelecionado] = useState<MunicipalitySummary | null>(null)
  const [nivel, setNivel] = useState<RiskLevel | null>(null)
  const largo = useMediaQuery('(min-width: 1024px)')
  const atual = selecionado ?? dados?.ranking?.[0] ?? null

  useRegisterPageContext({
    kind: 'risco',
    label: 'Análise de risco epidemiológico',
    snapshot: { distribuicao: dados?.distribution ?? null },
  })

  const escolher = (m: MunicipalitySummary) => {
    setSelecionado(m)
    if (!largo)
      requestAnimationFrame(() =>
        document
          .getElementById('justificativa')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      )
  }

  return (
    <div className="hpv-page">
      <PageHeader
        title="Análise de Risco Epidemiológico"
        description="Classificação dos territórios e os indicadores que sustentam cada nível."
      />
      <GlobalFilters />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <EscalaDeRisco
            distribuicao={dados?.distribution}
            carregando={isPending}
            periodo={dados?.period ?? 'Sem período'}
            nivelAtivo={nivel}
            onNivel={setNivel}
          />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="lg:sticky lg:top-20 lg:order-2">
              <JustificativaDoRisco
                item={atual}
                posicao={
                  atual ? (dados?.ranking?.findIndex((r) => r.id === atual.id) ?? -1) + 1 : null
                }
                total={dados?.ranking?.length}
              />
            </div>
            <div className="lg:order-1">
              <RankingDeRisco
                ranking={dados?.ranking}
                carregando={isPending}
                escolhidoId={atual?.id ?? null}
                onEscolher={escolher}
                nivel={nivel}
                onLimparNivel={() => setNivel(null)}
              />
            </div>
          </div>
        </>
      )}

      <RodapeDaFonte
        indicador="risco"
        source={dados?.source}
        sourceUrl={dados?.sourceUrl ?? undefined}
        period={dados?.period}
      />
    </div>
  )
}
