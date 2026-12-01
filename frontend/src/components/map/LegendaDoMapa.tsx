import { NO_DATA_TOKEN, SCALE_BANDS } from '@/constants/risk'
import { cn } from '@/utils/cn'

/** Intervalo de uma faixa: "abaixo de X", "X a Y" ou "X ou mais" — `ie`. */
function intervaloDaFaixa(
  indice: number,
  limites: number[],
  formatar: (valor: number) => string,
): string {
  const de = limites[indice - 1]
  const ate = limites[indice]
  if (de === undefined && ate !== undefined) return `abaixo de ${formatar(ate)}`
  if (de !== undefined && ate === undefined) return `${formatar(de)} ou mais`
  if (de !== undefined && ate !== undefined) return `${formatar(de)} a ${formatar(ate)}`
  return ''
}

interface LegendaDoMapaProps {
  title: string
  thresholds: number[]
  formatThreshold: (valor: number) => string
  className?: string
  /** Duas colunas, para caber embaixo do mapa no celular. */
  emLinha?: boolean
}

/**
 * Legenda das faixas do mapa — `C` de `agregacao-qDvQEG03.js`.
 *
 * Da faixa mais alta para a mais baixa, e "Sem dados" à parte, hachurado:
 * ausência de medida não é a faixa mais baixa.
 */
export function LegendaDoMapa({
  title,
  thresholds,
  formatThreshold,
  className,
  emLinha = false,
}: LegendaDoMapaProps) {
  return (
    <div
      className={cn('border-border-strong bg-surface shadow-card rounded-md border p-3', className)}
    >
      <p className="text-micro text-foreground font-semibold">{title}</p>
      <ul className={cn('mt-2', emLinha ? 'grid grid-cols-2 gap-x-3 gap-y-1' : 'space-y-1')}>
        {SCALE_BANDS.toReversed().map((faixa) => (
          <li
            key={faixa.band}
            className="text-micro text-foreground-secondary flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className="inline-block size-3 shrink-0 rounded-xs"
              style={{ backgroundColor: faixa.token }}
            />
            <span className="text-foreground font-medium">{faixa.label}</span>
            <span className="text-foreground-muted">
              {intervaloDaFaixa(
                SCALE_BANDS.findIndex((entrada) => entrada.band === faixa.band),
                thresholds,
                formatThreshold,
              )}
            </span>
          </li>
        ))}
        <li
          className={cn(
            'border-border text-micro text-foreground-secondary flex items-center gap-2 border-t pt-1',
            emLinha && 'col-span-2',
          )}
        >
          <span
            aria-hidden="true"
            className="no-data-hatch border-border inline-block size-3 shrink-0 rounded-xs border"
            style={{ backgroundColor: NO_DATA_TOKEN }}
          />
          <span className="text-foreground font-medium">Sem dados</span>
        </li>
      </ul>
    </div>
  )
}
