import { Hint } from '@/components/ui/tooltip'
import { CircleAlert, CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react'

import { RISK_META } from '@/constants/risk'
import { cn } from '@/utils/cn'

import type { RiskLevel } from '@/types/domain'

const ICONES = {
  baixo: CircleCheck,
  moderado: CircleAlert,
  elevado: TriangleAlert,
  critico: OctagonAlert,
}

const TINTAS = {
  good: 'bg-tint-good text-tint-good-fg',
  warning: 'bg-tint-warning text-tint-warning-fg',
  serious: 'bg-tint-serious text-tint-serious-fg',
  critical: 'bg-tint-critical text-tint-critical-fg',
}

interface RiskBadgeProps {
  level: RiskLevel | null
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Selo do nível de risco — `u` de `RiskBadge-BJJyIPjE.js`.
 *
 * Ícone + rótulo + cor; sem classificação, diz "Não classificado" em vez de
 * inventar um nível.
 */
export function RiskBadge({ level, size = 'md', className }: RiskBadgeProps) {
  if (level === null)
    return (
      <span
        className={cn(
          'bg-surface-alt text-foreground-muted inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium',
          size === 'sm' ? 'text-micro' : 'text-small',
          className,
        )}
      >
        Não classificado
      </span>
    )

  const meta = RISK_META[level]
  const Icone = ICONES[level]

  return (
    <Hint content={meta.description}>
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium',
          TINTAS[meta.tint],
          size === 'sm' ? 'text-micro' : 'text-small',
          className,
        )}
      >
        <Icone className={size === 'sm' ? 'size-3' : 'size-3.5'} aria-hidden="true" />
        {meta.label}
      </span>
    </Hint>
  )
}
