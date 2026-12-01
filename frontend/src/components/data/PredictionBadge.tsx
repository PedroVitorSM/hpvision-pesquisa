import { cn } from '@/utils/cn'

/**
 * Selo "Previsão" — `r` de `PredictionBadge-D1EM7Hsh.js`.
 *
 * Borda tracejada, como a linha prevista dos gráficos: o número estimado nunca
 * se passa por observado.
 */
export function PredictionBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'border-border-strong text-micro text-foreground-secondary inline-flex items-center rounded-sm border border-dashed px-1.5 py-px font-semibold tracking-wide uppercase',
        className,
      )}
    >
      Previsão
    </span>
  )
}
