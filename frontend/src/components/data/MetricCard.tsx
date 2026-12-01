import { Hint } from '@/components/ui/tooltip'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Building2,
  CheckCircle2,
  Layers,
  Minus,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { ElementType, ReactNode } from 'react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { PredictionBadge } from '@/components/data/PredictionBadge'
import { AjudaDaFonte } from '@/components/layout/BotaoDaFonte'
import { AnimatedNumber, Lift } from '@/components/motion'
import { Card } from '@/components/ui/card'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TREND_META } from '@/constants/risk'
import { GLOSSARY } from '@/constants/scientificGlossary'
import { NO_DATA, formatInteger, formatPercent, formatPercentagePoints } from '@/utils/format'
import { cn } from '@/utils/cn'

import type { AnalysisContext } from '@/features/assistant/types'
import type { Trend } from '@/types/domain'

type Formato = 'percent' | 'integer' | 'number'

function formatador(formato: Formato) {
  return (valor: number | null) =>
    valor === null
      ? NO_DATA
      : formato === 'percent'
        ? formatPercent(valor)
        : formato === 'integer'
          ? formatInteger(valor)
          : String(Math.round(valor))
}

/**
 * Mapeia o título da métrica para um ícone. A cor é neutra para não competir
 * com as cores que carregam significado epidemiológico.
 */
function obterIconeEMeta(
  title: string,
  predicted?: boolean,
): { Icon: ElementType; corFundo: string } {
  const t = title.toLowerCase()

  if (predicted || t.includes('previst') || t.includes('prediç')) {
    return {
      Icon: TrendingUp,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (t.includes('esquema completo')) {
    return {
      Icon: CheckCircle2,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (t.includes('cobertura')) {
    return {
      Icon: ShieldCheck,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (t.includes('meta')) {
    return {
      Icon: Target,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (
    t.includes('faltam') ||
    t.includes('déficit') ||
    t.includes('abaixo') ||
    t.includes('lacuna')
  ) {
    return {
      Icon: AlertTriangle,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (t.includes('risco')) {
    return {
      Icon: AlertOctagon,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (t.includes('dose')) {
    return {
      Icon: Layers,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (t.includes('unidade') || t.includes('estabelecimento') || t.includes('posto')) {
    return {
      Icon: Building2,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  if (
    t.includes('município') ||
    t.includes('menina') ||
    t.includes('menino') ||
    t.includes('populaç')
  ) {
    return {
      Icon: Users,
      corFundo: 'bg-surface-alt text-primary border-border',
    }
  }
  return {
    Icon: Activity,
    corFundo: 'bg-surface-alt text-foreground-secondary border-border',
  }
}

/**
 * Selo de variação do canto do cartão — o "↑ 4,5%" do CREMAC.
 *
 * A direção vem da tendência quando a API a dá; senão, do sinal da variação.
 * Verde sobe, vermelho cai, neutro fica — e a seta diz o mesmo que a cor.
 */
function SeloDeVariacao({
  trend,
  delta,
  rotulo,
  emphasis,
}: {
  trend: Trend | null | undefined
  delta: number | null | undefined
  rotulo: string
  emphasis: boolean
}) {
  const direcao: Trend =
    trend ?? (delta == null || delta === 0 ? 'stable' : delta > 0 ? 'up' : 'down')
  const Seta = direcao === 'up' ? ArrowUp : direcao === 'down' ? ArrowDown : Minus
  const meta = TREND_META[direcao]

  return (
    <Hint content={meta.description}>
      <span
        className={cn(
          'text-micro inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold transition-transform duration-200 group-hover:scale-105',
          emphasis
            ? 'bg-primary-foreground/10 text-primary-foreground'
            : direcao === 'up'
              ? 'bg-tint-good text-tint-good-fg shadow-xs'
              : direcao === 'down'
                ? 'bg-tint-critical text-tint-critical-fg shadow-xs'
                : 'bg-surface-alt text-foreground-secondary border-border/50 border',
        )}
      >
        <Seta className="size-3" aria-hidden="true" />
        {delta == null ? meta.label : <span data-tabular>{formatPercentagePoints(delta)}</span>}
        <span className="sr-only"> {delta == null ? '' : rotulo}</span>
      </span>
    </Hint>
  )
}

export interface MetricCardProps {
  title: string
  value: number | null
  format?: Formato
  /** Texto pronto no lugar do número animado. */
  rawValue?: ReactNode
  delta?: number | null
  deltaLabel?: string
  trend?: Trend | null
  /** Explicação do indicador, no ícone de informação ao lado do título. */
  tooltip?: string
  /** Linha de apoio sob o valor — o "valor do mês anterior" do CREMAC. */
  nota?: ReactNode
  notaDetalhe?: ReactNode
  predicted?: boolean
  analysis?: AnalysisContext
  /** Cartão de destaque executivo com alto contraste tonal. */
  emphasis?: boolean
  /** Rota de detalhe: vira o "Ver detalhes →" do pé. */
  href?: string
  loading?: boolean
  footer?: ReactNode
  className?: string
}

/**
 * Cartão de indicador com hierarquia compacta e status em cores reservadas aos
 * próprios estados epidemiológicos.
 */
export function MetricCard({
  title,
  value,
  format = 'percent',
  rawValue,
  delta,
  deltaLabel = 'em relação ao período anterior',
  trend,
  tooltip,
  nota,
  notaDetalhe,
  predicted = false,
  analysis,
  emphasis = false,
  href,
  loading = false,
  footer,
  className,
}: MetricCardProps) {
  const semValor = value === null
  const formatar = formatador(format)
  const temSelo = !loading && (trend != null || delta != null)
  const classeDaNota = cn(
    'text-micro mt-1.5',
    emphasis ? 'text-primary-foreground/75' : 'text-foreground-secondary',
  )

  const { Icon, corFundo } = obterIconeEMeta(title, predicted)

  return (
    <Lift disabled={!href}>
      <Card
        className={cn(
          'group relative h-full min-h-28 gap-0 overflow-hidden rounded-2xl border py-0 transition-colors duration-150 sm:min-h-36',
          emphasis
            ? 'border-primary/30 bg-primary text-primary-foreground hover:bg-primary-hover'
            : 'border-border bg-card hover:border-border-strong',
          className,
        )}
      >
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          {/* Cabeçalho do Card: Ícone Tonal + Título + Badges de Ação */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-lg border',
                  emphasis
                    ? 'border-primary-foreground/15 bg-primary-foreground/10 text-primary-foreground'
                    : corFundo,
                )}
                aria-hidden="true"
              >
                <Icon className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'text-body-sm font-semibold tracking-tight text-pretty',
                      emphasis ? 'text-primary-foreground' : 'text-foreground',
                    )}
                  >
                    {title}
                  </span>
                  {tooltip && !emphasis ? <AjudaDaFonte content={tooltip} label={title} /> : null}
                </div>
              </div>
            </div>

            <div className="-mt-0.5 flex shrink-0 items-center gap-1.5">
              {predicted ? <PredictionBadge /> : null}
              {temSelo ? (
                <SeloDeVariacao
                  trend={trend}
                  delta={delta}
                  rotulo={deltaLabel}
                  emphasis={emphasis}
                />
              ) : null}
              {analysis ? (
                <AIAnalysisButton
                  context={analysis}
                  className={cn(
                    '',
                    emphasis && 'text-primary-foreground/80 hover:text-primary-foreground',
                  )}
                />
              ) : null}
            </div>
          </div>

          {/* Valor Numérico Monumental */}
          <div className="mt-3">
            {loading ? (
              <Skeleton className="h-9 w-32" />
            ) : (
              <p
                className={cn(
                  'font-display leading-none font-extrabold tracking-tight',
                  semValor
                    ? 'text-body text-foreground-muted'
                    : emphasis
                      ? 'text-primary-foreground text-[1.875rem] sm:text-[2.125rem]'
                      : 'text-foreground text-[1.875rem] sm:text-[2.125rem]',
                )}
              >
                {rawValue === undefined ? (
                  <AnimatedNumber value={value} format={formatar} />
                ) : (
                  rawValue
                )}
              </p>
            )}

            {/* Micro-Barra de Progresso Fluida para Métricas Percentuais */}
            {format === 'percent' && rawValue === undefined && value !== null && !loading ? (
              <div className="mt-3 space-y-1.5" aria-hidden="true">
                <div className="bg-border/60 relative h-1.5 w-full overflow-hidden rounded-full">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-700 ease-out',
                      value >= 90
                        ? 'bg-status-good'
                        : value >= 75
                          ? 'bg-status-warning'
                          : 'bg-status-critical',
                    )}
                    style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
                  />
                </div>
                <div className="text-foreground-muted flex items-center justify-between text-[10px] font-medium">
                  <span>0%</span>
                  <span className="text-primary flex items-center gap-1 font-semibold">
                    <span className="bg-primary size-1 rounded-full" />
                    Meta 90%
                  </span>
                  <span>100%</span>
                </div>
              </div>
            ) : null}

            {loading ? (
              <Skeleton className="mt-2 h-4 w-40" />
            ) : nota ? (
              notaDetalhe ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className={cn(classeDaNota, 'cursor-help font-medium')}>{nota}</p>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">{notaDetalhe}</TooltipContent>
                </Tooltip>
              ) : (
                <p className={cn(classeDaNota, 'font-medium')}>{nota}</p>
              )
            ) : null}

            {format === 'percent' && rawValue === undefined && value !== null && value > 100 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <p className="text-status-warning text-micro mt-1 cursor-help font-medium">
                    Registro acima da população-alvo
                  </p>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">{GLOSSARY.coberturaAcimaDeCem}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>

          {footer ? (
            <div
              className={cn(
                'mt-4 border-t pt-3',
                emphasis ? 'border-primary-foreground/15' : 'border-border',
              )}
            >
              {footer}
            </div>
          ) : null}
        </div>

        {href ? (
          <Link
            to={href}
            aria-label={`Abrir detalhe de ${title}`}
            className={cn(
              'text-body-sm flex items-center justify-center gap-1.5 border-t py-2.5 font-semibold transition-colors duration-150',
              emphasis
                ? 'border-primary-foreground/15 text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground'
                : 'border-border text-foreground-secondary hover:text-foreground hover:bg-surface-alt',
            )}
          >
            Ver detalhes
            <ArrowRight
              className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ) : null}
      </Card>
    </Lift>
  )
}
