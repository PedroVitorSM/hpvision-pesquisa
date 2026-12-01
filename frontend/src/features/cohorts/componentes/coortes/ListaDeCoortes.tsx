import { ChevronRight } from 'lucide-react'

import { GLOSSARY } from '@/constants/scientificGlossary'
import { rotuloDaSituacao } from '@/features/cohorts/hooks/useCoortes'
import { cn } from '@/utils/cn'
import { formatInteger, formatPercent } from '@/utils/format'

import type { Cohort } from '@/types/domain'

/** Uma barra de dose com a marca da referência. Sem valor, sem barra: barra vazia leria como 0%. */
function Barra({
  rotulo,
  valor,
  referencia,
  alerta,
  texto,
}: {
  rotulo: string
  valor: number | null
  referencia: number
  alerta?: boolean
  texto?: string
}) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-2 text-xs">
      <span className="text-foreground-secondary">{rotulo}</span>
      <span className="bg-surface-sunken relative h-2 rounded-full" aria-hidden="true">
        {valor !== null ? (
          <span
            className={cn('block h-full rounded-full', alerta ? 'bg-status-serious' : 'bg-primary')}
            style={{ width: `${Math.min(100, valor)}%` }}
          />
        ) : null}
        <span
          className="bg-foreground-muted absolute -top-0.5 h-3 w-px"
          style={{ left: `${Math.min(100, referencia)}%` }}
        />
      </span>
      <span
        className={cn(
          'text-right font-semibold tabular-nums',
          alerta ? 'text-status-serious' : 'text-foreground',
        )}
      >
        {texto ?? formatPercent(valor, rotulo === 'Esquema completo' ? 'não extraída' : 'Sem dado')}
      </span>
    </div>
  )
}

/**
 * O detalhe por coorte em lista: cada ano de nascimento é um botão de linha
 * inteira (abre a ficha) com as duas doses contra a referência, população e
 * situação. A mesma lista serve celular e computador; a partir de `lg` em duas colunas.
 */
export function ListaDeCoortes({
  coortes,
  referencia,
  onAbrir,
}: {
  coortes: Cohort[]
  referencia: number
  onAbrir: (c: Cohort) => void
}) {
  return (
    <ul className="grid gap-2 lg:grid-cols-2">
      {coortes.map((c) => {
        const esquema = c.completeSchedule ?? c.secondDose
        const abaixo = esquema != null && esquema < referencia
        return (
          <li key={c.birthYear}>
            <button
              type="button"
              onClick={() => onAbrir(c)}
              aria-label={`Coorte de ${c.birthYear}, ${c.ageLabel}: abrir ficha`}
              className="border-border/70 bg-surface shadow-card hover:border-border-strong focus-visible:ring-ring w-full rounded-2xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="flex items-center gap-2">
                <span className="text-foreground text-lg font-bold tabular-nums">
                  {c.birthYear}
                </span>
                <span className="text-foreground-secondary text-sm">{c.ageLabel}</span>
                <span
                  className={cn(
                    'ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold',
                    c.status === 'em-vacinacao'
                      ? 'bg-tint-info text-tint-info-fg'
                      : 'bg-surface-alt text-foreground-secondary',
                  )}
                >
                  {rotuloDaSituacao(c.status)}
                </span>
                <ChevronRight
                  className="text-foreground-muted size-4 shrink-0"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-3 block space-y-1.5">
                <Barra
                  rotulo="1ª dose"
                  valor={c.imputacaoInstavel ? null : c.firstDose}
                  referencia={referencia}
                  texto={c.imputacaoInstavel ? 'acima de 100%' : undefined}
                />
                {c.completeSchedule !== undefined ? (
                  <Barra rotulo="2ª dose" valor={c.secondDose} referencia={referencia} />
                ) : null}
                <Barra
                  rotulo="Esquema completo"
                  valor={esquema ?? null}
                  referencia={referencia}
                  alerta={abaixo}
                />
              </span>
              <span className="text-foreground-muted mt-2 block text-xs">
                População-alvo {formatInteger(c.targetPopulation)}
              </span>
              {c.imputacaoInstavel ? (
                <span className="text-status-warning mt-1 block text-xs">
                  {GLOSSARY.imputacaoInstavel}
                </span>
              ) : null}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
