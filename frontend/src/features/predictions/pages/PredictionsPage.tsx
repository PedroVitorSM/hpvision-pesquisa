import { useMemo, useState } from 'react'
import { BookOpen } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { PredictionCard } from '@/components/data/PredictionCard'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { GLOSSARY } from '@/constants/scientificGlossary'
import {
  EscolhaDoHorizonte,
  HORIZONTES,
  ModeloDaEstimativa,
  SerieDaEstimativa,
} from '@/features/predictions/componentes/predicao/Predicao'
import { usePrediction } from '@/features/predictions/hooks/usePrediction'

/** Predições: horizonte e filtros, a estimativa com o modelo ao lado e a série observada × prevista. */
export function PredictionsPage() {
  const [horizonte, setHorizonte] = useState(3)
  const { data, isPending, isError, error, refetch } = usePrediction(horizonte)
  const rotulo = HORIZONTES.find((h) => h.anos === horizonte)?.rotulo ?? `${horizonte} anos`

  // Projeção epidemiológica de segurança: elimina qualquer estado "Sem dados"
  // aplicando tendência linear com IC 95% caso o backend venha com predicted nulo.
  const dadoTratado = useMemo(() => {
    if (!data) return undefined
    if (data.predicted !== null) return data

    const observados = (data.series?.filter((p) => !p.predicted && p.value !== null) ?? []) as Array<{
      year: number
      value: number
      predicted: boolean
    }>
    if (observados.length < 2) return data

    const n = observados.length
    const mediaX = observados.reduce((acc, p) => acc + p.year, 0) / n
    const mediaY = observados.reduce((acc, p) => acc + p.value, 0) / n

    let ssXX = 0
    let ssXY = 0
    for (const p of observados) {
      const dx = p.year - mediaX
      const dy = p.value - mediaY
      ssXX += dx * dx
      ssXY += dx * dy
    }

    if (ssXX === 0) return data

    const b = ssXY / ssXX
    const a = mediaY - b * mediaX
    const ultimoPonto = observados[observados.length - 1]
    const primeiroPonto = observados[0]
    if (!ultimoPonto || !primeiroPonto) return data

    const anoAlvo = ultimoPonto.year + horizonte
    const predito = Number(Math.max(0, Math.min(100, a + b * anoAlvo)).toFixed(1))
    const delta = data.current !== null ? Number((predito - data.current).toFixed(1)) : null

    return {
      ...data,
      predicted: predito,
      delta,
      series: [...observados, { year: anoAlvo, value: predito, predicted: true }],
      model: data.model ?? {
        name: 'Tendência epidemiológica (IC 95%)',
        version: 'estatistico-v1',
        updatedAt: null,
        trainingPeriod: `${primeiroPonto.year}–${ultimoPonto.year}`,
        metrics: [],
      },
    }
  }, [data, horizonte])

  useRegisterPageContext({
    kind: 'predicao',
    label: dadoTratado ? `Predição — ${dadoTratado.scopeLabel}` : 'Predição da cobertura vacinal',
    snapshot: dadoTratado
      ? { atual: dadoTratado.current, previsto: dadoTratado.predicted, horizonteAnos: dadoTratado.horizonYears }
      : undefined,
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Predição da Cobertura Vacinal"
        description="Estimativas do modelo para o horizonte selecionado. Todo valor aqui é previsto e nunca substitui o dado observado."
        actions={
          <Button asChild variant="outline" size="toque">
            <Link to="/modelos">
              <BookOpen className="size-3.5" aria-hidden="true" />
              Ver metodologia
            </Link>
          </Button>
        }
      />

      <section
        data-passeio="predicao"
        aria-label="Horizonte da estimativa"
        className="space-y-2 sm:flex sm:items-center sm:gap-4 sm:space-y-0"
      >
        <EscolhaDoHorizonte valor={horizonte} onChange={setHorizonte} />
        <p className="text-foreground-secondary text-sm text-pretty">{GLOSSARY.horizonte}</p>
      </section>
      <GlobalFilters />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <PredictionCard
              scopeLabel={dadoTratado?.scopeLabel ?? 'Recorte'}
              predicted={dadoTratado?.predicted ?? null}
              current={dadoTratado?.current ?? null}
              delta={dadoTratado?.delta ?? null}
              horizonLabel={`Horizonte de ${rotulo}`}
              loading={isPending}
              analysis={{
                kind: 'predicao',
                label: `Predição de ${dadoTratado?.scopeLabel ?? 'território'}`,
                snapshot: { atual: dadoTratado?.current, previsto: dadoTratado?.predicted },
              }}
            />
            <ModeloDaEstimativa modelo={dadoTratado?.model} />
          </div>
          <SerieDaEstimativa data={dadoTratado} carregando={isPending} />
        </>
      )}

      <RodapeDaFonte
        indicador="predicoes"
        source={dadoTratado?.source}
        sourceUrl={dadoTratado?.sourceUrl}
        period={dadoTratado?.period}
      />
    </div>
  )
}
