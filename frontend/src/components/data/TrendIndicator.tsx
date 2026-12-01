import { Hint } from '@/components/ui/tooltip'
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'

import { TREND_META } from '@/constants/risk'
import { formatPercentagePoints } from '@/utils/format'
import { cn } from '@/utils/cn'

import type { Trend } from '@/types/domain'

const ICONES = { up: ArrowUpRight, down: ArrowDownRight, stable: ArrowRight }

interface TrendIndicatorProps {
  trend: Trend | null
  /** Variação em pontos percentuais; sem ela, só o rótulo. */
  delta?: number | null
  /** Só a seta, com o rótulo para leitor de tela. */
  iconOnly?: boolean
  className?: string
}

/**
 * Seta e rótulo da tendência — `u` de `TrendIndicator-CWoakXV7.js`.
 *
 * Cor e seta dizem a mesma coisa que o rótulo: nada depende só da cor.
 */
export function TrendIndicator({ trend, delta, iconOnly = false, className }: TrendIndicatorProps) {
  if (trend === null)
    return <span className={cn('text-small text-foreground-muted', className)}>—</span>

  const Icone = ICONES[trend]
  const meta = TREND_META[trend]

  return (
    <Hint content={meta.description}>
      <span
        className={cn(
          'text-small inline-flex items-center gap-1 font-medium',
          trend === 'up'
            ? 'text-tint-good-fg'
            : trend === 'down'
              ? 'text-tint-critical-fg'
              : 'text-foreground-secondary',
          className,
        )}
      >
        <Icone className="size-3.5" aria-hidden="true" />
        {iconOnly ? <span className="sr-only">{meta.label}</span> : <span>{meta.label}</span>}
        {delta == null ? null : (
          <span className="text-foreground-secondary font-normal" data-tabular>
            {formatPercentagePoints(delta)}
          </span>
        )}
      </span>
    </Hint>
  )
}
