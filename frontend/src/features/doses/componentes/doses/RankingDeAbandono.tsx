import { formatPercent, formatPercentagePoints } from '@/utils/format'

import type { DropoutRow } from '@/types/domain'

/**
 * Onde mais gente começa o esquema e não termina, em ordem. Cada linha mostra
 * a perda como o trecho entre o fim do esquema completo e o fim da 1ª dose,
 * na mesma barra; sem um dos dois, não há trecho desenhado.
 */
export function RankingDeAbandono({ linhas }: { linhas: DropoutRow[] }) {
  return (
    <section
      aria-labelledby="abandono-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border"
    >
      <header className="p-4 sm:p-5">
        <span className="bg-tint-serious text-tint-serious-fg inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
          Prioridade de Busca Ativa
        </span>
        <h2 id="abandono-titulo" className="text-foreground mt-1.5 text-lg font-semibold">
          Municípios com maior abandono
        </h2>
        <p className="text-foreground-secondary mt-0.5 text-sm">
          Onde a diferença entre iniciar e concluir o esquema é maior.
        </p>
      </header>
      <ol className="divide-border border-border divide-y border-t">
        {linhas.map((l, i) => (
          <li
            key={l.id}
            className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 sm:px-5"
          >
            <span className="text-foreground-muted text-sm tabular-nums">{i + 1}</span>
            <span className="text-foreground font-semibold break-words sm:truncate">{l.label}</span>
            <span className="text-status-serious text-sm font-bold tabular-nums">
              {l.dropout !== null
                ? formatPercentagePoints(l.dropout)
                : l.onlyFirstDose != null
                  ? `${formatPercent(l.onlyFirstDose)} só 1ª dose`
                  : 'sem dado'}
            </span>
            <span
              className="bg-surface-sunken relative col-span-2 col-start-2 h-2 rounded-full"
              aria-hidden="true"
            >
              {l.firstDose !== null ? (
                <span
                  className="bg-status-serious/40 absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${Math.min(100, l.firstDose)}%` }}
                />
              ) : null}
              {l.secondDose !== null ? (
                <span
                  className="bg-primary absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${Math.min(100, l.secondDose)}%` }}
                />
              ) : null}
            </span>
            <span className="text-foreground-muted col-span-2 col-start-2 text-xs tabular-nums">
              1ª dose {formatPercent(l.firstDose, 'sem dado')} → esquema completo{' '}
              {formatPercent(l.secondDose, 'sem dado')}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
