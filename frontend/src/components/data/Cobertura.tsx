import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { GLOSSARY } from '@/constants/scientificGlossary'
import { formatPercent } from '@/utils/format'
import { cn } from '@/utils/cn'

interface CoberturaProps {
  value: number | null
  fallback?: string
  className?: string
}

/**
 * Percentual de cobertura — `c` de `Cobertura-CbBDZbUL.js`.
 *
 * Acima de 100% não é erro de conta: o registro passou da população-alvo
 * estimada. O número aparece como veio, marcado, com a explicação na dica.
 */
export function Cobertura({ value, fallback, className }: CoberturaProps) {
  const texto = formatPercent(value, fallback ?? '—')

  if (value === null || value <= 100) return <span className={className}>{texto}</span>

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'text-status-warning decoration-status-warning/50 inline-flex cursor-help items-baseline gap-1 underline decoration-dotted underline-offset-4',
            className,
          )}
        >
          {texto}
          <span aria-hidden="true" className="text-micro">
            ↑
          </span>
          <span className="sr-only">— registro acima da população-alvo</span>
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p className="mb-1 font-semibold">Registro acima da população-alvo</p>
        {GLOSSARY.coberturaAcimaDeCem}
      </TooltipContent>
    </Tooltip>
  )
}
