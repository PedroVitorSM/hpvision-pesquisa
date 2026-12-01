import {
  ArrowUpRight,
  Building2,
  Gauge,
  MapPin,
  ShieldCheck,
  Syringe,
  Target,
  TrendingDown,
  TriangleAlert,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { PredictionBadge } from '@/components/data/PredictionBadge'
import { AjudaDaFonte } from '@/components/layout/BotaoDaFonte'
import { AnimatedNumber } from '@/components/motion'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { GLOSSARY } from '@/constants/scientificGlossary'
import { cn } from '@/utils/cn'
import {
  NO_DATA,
  formatCompact,
  formatInteger,
  formatPercent,
  formatPercentagePoints,
} from '@/utils/format'

import type { AnalysisContext } from '@/features/assistant/types'
import type { DashboardSummary, VaccinationGapSummary } from '@/types/domain'

interface Indicador {
  titulo: string
  valor: number | null
  formato?: 'percent' | 'integer'
  delta?: number | null
  nota?: string
  ajuda: string
  href?: string
  analysis?: AnalysisContext
  previsto?: boolean
  carregando: boolean
  destaque?: boolean
  icone?: LucideIcon
  tom?: keyof typeof TONS
  /** Série curta para as mini-barras do cartão (ex.: doses por mês). */
  serie?: number[]
  /** Segunda linha de dado, derivada do que a API já devolveu. */
  extra?: string
}

/** Chip do ícone: quadrado arredondado tingido, como nos cartões do shot Ninjae. */
const TONS = {
  info: 'bg-tint-info text-tint-info-fg',
  good: 'bg-tint-good text-tint-good-fg',
  warning: 'bg-tint-warning text-tint-warning-fg',
  critical: 'bg-tint-critical text-tint-critical-fg',
} as const

/** Mini-barras da série do cartão: a forma do período, sem eixo. */
function MiniBarras({ valores }: { valores: number[] }) {
  const maximo = Math.max(...valores, 1)
  return (
    <div className="mt-3 flex h-9 items-end gap-1" aria-hidden="true">
      {valores.map((valor, i) => (
        <span
          key={i}
          className="from-destaque-claro to-destaque flex-1 rounded-sm bg-gradient-to-t"
          style={{ height: `${Math.max(10, (valor / maximo) * 100)}%` }}
        />
      ))}
    </div>
  )
}

/** Um indicador: nome com ajuda, valor (ou esqueleto, ou "sem dado"), variação e nota. */
function CartaoDoIndicador({
  titulo,
  valor,
  formato = 'percent',
  delta,
  nota,
  ajuda,
  href,
  analysis,
  previsto,
  carregando,
  destaque,
  icone: Icone = Gauge,
  tom = 'info',
  serie,
  extra,
}: Indicador) {
  const formatar = (v: number | null) =>
    v === null ? NO_DATA : formato === 'percent' ? formatPercent(v) : formatInteger(v)
  return (
    <article
      className={cn(
        'border-border/70 bg-surface shadow-card flex h-full min-w-0 flex-col rounded-2xl border p-4 sm:p-5',
        destaque && 'hpv-indicador-destaque border-primary/25 bg-accent/40',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          aria-hidden="true"
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', TONS[tom])}
        >
          <Icone className="size-[18px]" />
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          {previsto ? <PredictionBadge /> : null}
          {analysis ? <AIAnalysisButton context={analysis} /> : null}
          {href ? (
            <Link
              to={href}
              aria-label={`Abrir detalhe de ${titulo}`}
              className="text-foreground-muted hover:bg-surface-sunken hover:text-foreground flex size-11 items-center justify-center rounded-full transition-colors sm:size-8"
            >
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      <h3 className="text-foreground-secondary mt-4 flex min-h-5 items-center gap-1.5 text-sm leading-5 font-medium">
        <span className="min-w-0">{titulo}</span>
        <AjudaDaFonte content={ajuda} label={titulo} />
      </h3>

      <div className="flex flex-1 flex-col pt-2.5">
        {carregando ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p
              className={cn(
                'text-foreground leading-none tracking-tight tabular-nums',
                valor === null ? 'text-base font-medium' : 'text-2xl font-bold sm:text-3xl',
              )}
            >
              <span className="break-words">
                <AnimatedNumber value={valor} format={formatar} />
              </span>
            </p>
            {delta != null ? (
              <span className="ml-auto flex flex-col items-end gap-0.5">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                    delta > 0
                      ? 'bg-tint-good text-tint-good-fg'
                      : delta < 0
                        ? 'bg-tint-critical text-tint-critical-fg'
                        : 'bg-surface-alt text-foreground-muted',
                  )}
                >
                  {delta > 0 ? '↗ ' : delta < 0 ? '↘ ' : ''}
                  {formatPercentagePoints(delta)}
                  <span className="sr-only"> em relação ao período anterior</span>
                </span>
                <span aria-hidden="true" className="text-foreground-muted text-[10px]">
                  variação no período
                </span>
              </span>
            ) : null}
          </div>
        )}
        <p className="text-foreground-secondary mt-3 min-h-5 text-xs leading-5">
          {!carregando
            ? (nota ?? (valor === null ? 'Sem valor disponível para este recorte.' : ' '))
            : ' '}
        </p>
        {!carregando && extra ? (
          <p className="text-foreground-muted mt-1 text-xs leading-5">{extra}</p>
        ) : null}
        <div className="mt-auto">
          {!carregando && serie && serie.length > 1 ? <MiniBarras valores={serie} /> : null}
        </div>
      </div>
    </article>
  )
}

/**
 * Os indicadores do recorte. Com o microdado individual (esquema completo,
 * doses, unidades) mostra os dele; sem ele, os do agregado. "Faltam vacinar"
 * vem da lacuna, aparece nos dois casos e ocupa a linha toda no celular.
 */
export function Indicadores({
  resumo,
  carregando,
  lacuna,
  lacunaCarregando,
  periodo,
}: {
  resumo: DashboardSummary | undefined
  carregando: boolean
  lacuna: VaccinationGapSummary | null | undefined
  lacunaCarregando: boolean
  periodo: string
}) {
  const temMicrodado = resumo?.completeSchedule != null || resumo?.dosesInYear != null
  const ajudaDaLacuna = [
    lacuna
      ? `Entre ${formatInteger(lacuna.faltamMin)} e ${formatInteger(lacuna.faltamMax)}.`
      : null,
    (lacuna?.municipiosIndeterminados ?? 0) > 0
      ? `${lacuna?.municipiosIndeterminados} municípios ficaram sem número: o registro deles não sustenta uma estimativa.`
      : null,
    lacuna?.anoIncompleto?.aviso ?? null,
    GLOSSARY.faltamVacinar,
  ]
    .filter(Boolean)
    .join(' ')

  const lista: Indicador[] = [
    {
      titulo: 'Faltam vacinar',
      valor: lacuna?.faltam ?? null,
      formato: 'integer',
      ajuda: ajudaDaLacuna,
      nota: lacuna
        ? `Estimativa entre ${formatCompact(lacuna.faltamMin)} e ${formatCompact(lacuna.faltamMax)} pessoas`
        : undefined,
      href: '/municipios',
      carregando: lacunaCarregando,
      destaque: true,
      icone: Users,
      tom: 'warning',
      extra:
        resumo?.coverage != null
          ? `≈ ${formatPercent(100 - resumo.coverage)} da população-alvo`
          : undefined,
      analysis: {
        kind: 'kpi',
        label: 'Adolescentes que faltam vacinar',
        snapshot: {
          faltam: lacuna?.faltam,
          minimo: lacuna?.faltamMin,
          maximo: lacuna?.faltamMax,
          municipiosSemNumero: lacuna?.municipiosIndeterminados,
          periodo,
        },
      },
    },
    ...(temMicrodado
      ? ([
          {
            titulo: 'Esquema completo',
            valor: resumo?.completeSchedule ?? null,
            ajuda: GLOSSARY.esquemaCompleto,
            carregando,
            icone: ShieldCheck,
            tom: 'good',
            extra:
              resumo?.peopleStarted != null && resumo?.peopleCompleted != null
                ? `${formatInteger(resumo.peopleStarted - resumo.peopleCompleted)} pessoas ainda não concluíram`
                : undefined,
            nota:
              resumo?.peopleCompleted != null && resumo?.peopleStarted != null
                ? `${formatCompact(resumo.peopleCompleted)} de ${formatCompact(resumo.peopleStarted)} pessoas que iniciaram`
                : undefined,
            analysis: {
              kind: 'kpi',
              label: 'Esquema completo',
              snapshot: {
                percentual: resumo?.completeSchedule,
                completaram: resumo?.peopleCompleted,
                iniciaram: resumo?.peopleStarted,
              },
            },
          },
          {
            titulo: 'Doses aplicadas',
            valor: resumo?.dosesInYear ?? null,
            formato: 'integer',
            ajuda: GLOSSARY.dosesAplicadas,
            carregando,
            icone: Syringe,
            href: '/doses',
            serie: [...(resumo?.monthlyDoses ?? [])]
              .sort((a, b) => a.month - b.month)
              .map((m) => m.doses),
            nota:
              resumo?.dosesInYear != null && (resumo?.monthlyDoses?.length ?? 0) > 0
                ? `Média de ${formatCompact(resumo.dosesInYear / (resumo.monthlyDoses?.length ?? 1))} doses por mês`
                : undefined,
          },
          {
            titulo: 'Unidades ativas',
            valor: resumo?.activeUnits ?? null,
            formato: 'integer',
            ajuda: GLOSSARY.unidadesAtivas,
            carregando,
            icone: Building2,
            extra: 'Ao menos uma dose registrada no ano',
            nota:
              resumo?.dosesInYear != null && resumo?.activeUnits
                ? `Média de ${formatInteger(Math.round(resumo.dosesInYear / resumo.activeUnits))} doses por unidade`
                : undefined,
            href: '/unidades',
          },
        ] satisfies Indicador[])
      : ([
          {
            titulo: 'Cobertura atual',
            valor: resumo?.coverage ?? null,
            delta: resumo?.coverageDelta,
            ajuda: GLOSSARY.coberturaAtual,
            carregando,
            icone: Gauge,
            tom: 'good',
            analysis: {
              kind: 'kpi',
              label: 'Cobertura atual',
              snapshot: { valor: resumo?.coverage, variacao: resumo?.coverageDelta, periodo },
            },
          },
          {
            titulo: 'Meta',
            valor: resumo?.target ?? null,
            ajuda: GLOSSARY.meta,
            carregando,
            icone: Target,
          },
          {
            titulo: 'Municípios analisados',
            valor: resumo?.analysedMunicipalities ?? null,
            formato: 'integer',
            ajuda: GLOSSARY.municipiosAnalisados,
            carregando,
            icone: MapPin,
            href: '/municipios',
          },
          {
            titulo: 'Abaixo da referência',
            valor: resumo?.belowReference ?? null,
            formato: 'integer',
            ajuda: GLOSSARY.abaixoDaReferencia,
            carregando,
            icone: TrendingDown,
            tom: 'warning',
            analysis: {
              kind: 'kpi',
              label: 'Municípios abaixo da referência',
              snapshot: { quantidade: resumo?.belowReference, meta: resumo?.target },
            },
          },
          {
            titulo: 'Risco elevado',
            valor: resumo?.highRisk ?? null,
            formato: 'integer',
            ajuda: GLOSSARY.riscoElevado,
            carregando,
            icone: TriangleAlert,
            tom: 'critical',
            analysis: {
              kind: 'risco',
              label: 'Municípios em risco elevado',
              snapshot: { quantidade: resumo?.highRisk },
            },
          },
          {
            titulo: 'Cobertura prevista',
            valor: resumo?.predictedCoverage ?? null,
            delta: resumo?.predictedCoverageDelta,
            ajuda: GLOSSARY.coberturaPrevista,
            previsto: true,
            carregando,
            analysis: {
              kind: 'predicao',
              label: 'Cobertura prevista',
              snapshot: { valor: resumo?.predictedCoverage, observado: resumo?.coverage },
            },
          },
        ] satisfies Indicador[])),
  ]

  return (
    <section
      aria-label="Indicadores do recorte"
      className={cn('hpv-indicadores', !temMicrodado && 'hpv-indicadores-agregados')}
    >
      {lista.map((i) => (
        <CartaoDoIndicador key={i.titulo} {...i} />
      ))}
    </section>
  )
}
