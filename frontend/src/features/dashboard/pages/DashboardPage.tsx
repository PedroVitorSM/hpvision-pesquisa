import { useNavigate } from 'react-router'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { SinteseDaIris } from '@/features/dashboard/componentes/SinteseDaIris'
import { Abertura, DESCRICAO, TITULO } from '@/features/dashboard/componentes/visao/Abertura'
import { AssistenteDaIris } from '@/features/dashboard/componentes/visao/AssistenteDaIris'
import { Atencao } from '@/features/dashboard/componentes/visao/Atencao'
import { DestaquesDeCobertura } from '@/features/dashboard/componentes/visao/DestaquesDeCobertura'
import { Evolucao } from '@/features/dashboard/componentes/visao/Evolucao'
import { Indicadores } from '@/features/dashboard/componentes/visao/Indicadores'
import { MapaResumido } from '@/features/dashboard/componentes/visao/MapaResumido'
import { OndeAgir } from '@/features/dashboard/componentes/visao/OndeAgir'
import { Risco } from '@/features/dashboard/componentes/visao/Risco'
import { useDashboard, useLacuna } from '@/features/dashboard/hooks/useDashboard'
import { AvisoDeCobertura } from '@/features/municipalities/componentes/AvisoDeCobertura'
import { useAssistantStore } from '@/stores/assistantStore'
import { useFilterStore } from '@/stores/filterStore'

/**
 * Visão Geral: abertura com filtros e pergunta à Nira, indicadores, evolução e
 * risco, os municípios em atenção, o mapa resumido e a síntese. Uma coluna no
 * celular; a partir de `lg`, pares 2/3 + 1/3. Cada bloco trata o próprio vazio.
 */
export function DashboardPage() {
  const navigate = useNavigate()
  const setDraft = useAssistantStore((s) => s.setDraft)
  const aplicado = useFilterStore((s) => s.applied)
  const { data: resumo, isPending, isError, error, refetch } = useDashboard()
  const { data: lacuna, isPending: lacunaCarregando } = useLacuna()

  const perguntar = (texto: string) => {
    setDraft(texto)
    void navigate('/iris')
  }

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Visão geral da cobertura vacinal',
    snapshot: resumo
      ? {
          cobertura: resumo.coverage,
          meta: resumo.target,
          municipiosAnalisados: resumo.analysedMunicipalities,
          abaixoDaReferencia: resumo.belowReference,
          riscoElevado: resumo.highRisk,
          coberturaPrevista: resumo.predictedCoverage,
          periodo: resumo.period,
        }
      : undefined,
  })

  if (isError)
    return (
      <div className="hpv-page">
        <PageHeader title={TITULO} description={DESCRICAO} />
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    )

  const fonte = resumo?.source ?? 'Fonte não informada'
  const periodo = resumo?.period ?? 'carregando…'
  const ano = aplicado.period.split('-')[1] ?? ''

  return (
    <div className="hpv-page">
      <Abertura periodo={periodo} />
      <AvisoDeCobertura
        anoReferencia={lacuna?.summary?.anoReferencia}
        municipiosComNumero={lacuna?.summary?.municipiosComNumero}
      />

      {/* Duas colunas como no shot Kitto: indicadores, gráfico e tabela; e à direita rosca, Nira e lista. */}
      <div className="hpv-kitto">
        <div className="flex min-w-0 flex-col gap-[var(--hpv-page-gap,1.5rem)]">
          <div data-passeio="dashboard-indicadores">
            <Indicadores
              resumo={resumo}
              carregando={isPending}
              lacuna={lacuna?.summary}
              lacunaCarregando={lacunaCarregando}
              periodo={periodo}
            />
          </div>
          <Evolucao
            resumo={resumo}
            carregando={isPending}
            ano={ano}
            periodo={periodo}
            fonte={fonte}
          />
          <Atencao municipios={resumo?.attentionRanking ?? []} carregando={isPending} />
        </div>
        <div className="flex min-w-0 flex-col gap-[var(--hpv-page-gap,1.5rem)]">
          <Risco resumo={resumo} carregando={isPending} />
          <AssistenteDaIris onPerguntar={perguntar} />
          <SinteseDaIris
            resumo={resumo}
            lacuna={lacuna?.summary}
            onDiagnostico={() =>
              perguntar('Fazer diagnóstico epidemiológico completo deste recorte')
            }
          />
          <DestaquesDeCobertura />
        </div>
      </div>

      <OndeAgir
        itens={lacuna?.items}
        carregando={lacunaCarregando}
        ano={lacuna?.summary?.anoReferencia}
      />

      <MapaResumido fonte={fonte} fonteUrl={resumo?.sourceUrl} meta={resumo?.target ?? null} />

      <RodapeDaFonte
        indicador="dashboard-cobertura"
        source={resumo?.source}
        sourceUrl={resumo?.sourceUrl ?? undefined}
        period={resumo?.period}
      />
    </div>
  )
}
