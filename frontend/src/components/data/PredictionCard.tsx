import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { PredictionBadge } from '@/components/data/PredictionBadge'
import { AjudaDaFonte } from '@/components/layout/BotaoDaFonte'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { GLOSSARY } from '@/constants/scientificGlossary'
import { NO_DATA, formatPercent, formatPercentagePoints } from '@/utils/format'
import { cn } from '@/utils/cn'

import type { AnalysisContext } from '@/features/assistant/types'

interface PredictionCardProps {
  scopeLabel: string
  predicted: number | null
  current: number | null
  delta: number | null
  horizonLabel: string
  loading?: boolean
  analysis?: AnalysisContext
  className?: string
}

/**
 * Cartão da cobertura prevista — `f` de `PredictionCard-D413ZifA.js`.
 *
 * O número previsto vem sempre com o selo "Previsão" e ao lado do observado,
 * para a estimativa não ser lida como dado.
 */
export function PredictionCard({
  scopeLabel,
  predicted,
  current,
  delta,
  horizonLabel,
  loading = false,
  analysis,
  className,
}: PredictionCardProps) {
  return (
    <Card className={cn('gap-0 p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-micro text-foreground-secondary font-semibold tracking-wide uppercase">
              Cobertura prevista
            </p>
            <AjudaDaFonte content={GLOSSARY.coberturaPrevista} label="cobertura prevista" />
          </div>
          <p className="text-small text-foreground-secondary mt-0.5 text-pretty">
            {scopeLabel} · {horizonLabel}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <PredictionBadge />
          {analysis ? <AIAnalysisButton context={analysis} /> : null}
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-11 w-40" />
        ) : (
          <p
            className={cn(
              'font-display font-semibold tracking-tight',
              predicted === null
                ? 'text-body text-foreground-muted'
                : 'text-display text-foreground',
            )}
            data-tabular={predicted !== null || undefined}
          >
            {predicted === null ? NO_DATA : formatPercent(predicted)}
          </p>
        )}
      </div>

      <dl className="border-border mt-5 grid grid-cols-2 gap-4 border-t pt-4">
        <div>
          <dt className="text-small text-foreground-secondary">Cobertura observada</dt>
          <dd className="text-h3 text-foreground mt-0.5 font-semibold" data-tabular>
            {loading ? <Skeleton className="h-6 w-20" /> : formatPercent(current)}
          </dd>
        </div>
        <div>
          <dt className="text-small text-foreground-secondary">Variação estimada</dt>
          <dd className="text-h3 text-foreground mt-0.5 font-semibold" data-tabular>
            {loading ? <Skeleton className="h-6 w-20" /> : formatPercentagePoints(delta)}
          </dd>
        </div>
      </dl>
    </Card>
  )
}
