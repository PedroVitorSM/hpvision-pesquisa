import { Skeleton } from '@/components/ui/skeleton'
import { RISK_META, RISK_ORDER } from '@/constants/risk'
import { formatInteger, formatPercent } from '@/utils/format'

import { cn } from '@/utils/cn'

import type { RiskDistribution, RiskLevel } from '@/types/domain'

/**
 * A distribuição na escala: uma barra empilhada com a parte de cada nível e,
 * embaixo, um nível por linha com a contagem e o que o nível quer dizer.
 * Sem distribuição, "Não classificado" — nunca zero.
 */
export function EscalaDeRisco({
  distribuicao,
  carregando,
  periodo,
  nivelAtivo = null,
  onNivel,
}: {
  distribuicao: RiskDistribution[] | null | undefined
  carregando: boolean
  periodo: string
  /** Nível que filtra o ranking; clicar de novo limpa. */
  nivelAtivo?: RiskLevel | null
  onNivel?: (nivel: RiskLevel | null) => void
}) {
  const niveis = RISK_ORDER.map((nivel) => ({
    nivel,
    ...RISK_META[nivel],
    n: distribuicao?.find((d) => d.level === nivel)?.municipalities ?? null,
  }))
  const total = niveis.reduce((s, x) => s + (x.n ?? 0), 0)

  return (
    <section
      aria-labelledby="escala-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="escala-titulo" className="text-foreground text-lg font-semibold">
          Distribuição por risco
        </h2>
        <span className="text-foreground-muted text-xs">
          {carregando
            ? 'Carregando…'
            : total
              ? `${formatInteger(total)} municípios · ${periodo}`
              : periodo}
        </span>
      </div>

      {carregando ? (
        <Skeleton className="mt-4 h-3 w-full rounded-full" />
      ) : total > 0 ? (
        <div
          className="bg-surface-sunken mt-4 flex h-3 overflow-hidden rounded-full"
          aria-hidden="true"
        >
          {niveis.map((x) =>
            x.n ? (
              <div key={x.nivel} style={{ width: `${(x.n / total) * 100}%`, background: x.mark }} />
            ) : null,
          )}
        </div>
      ) : (
        <p className="text-foreground-secondary mt-3 text-sm">
          Classificação de risco indisponível: a distribuição aparece quando os critérios de
          classificação estiverem definidos para os filtros selecionados.
        </p>
      )}

      <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {niveis.map((x) => (
          <button
            key={x.nivel}
            type="button"
            aria-pressed={nivelAtivo === x.nivel}
            disabled={!onNivel || !x.n}
            onClick={() => onNivel?.(nivelAtivo === x.nivel ? null : x.nivel)}
            className={cn(
              'rounded-lg px-2 py-1 text-left transition-colors',
              onNivel && x.n ? 'hover:bg-surface-alt cursor-pointer' : 'cursor-default',
              nivelAtivo === x.nivel && 'bg-accent',
            )}
          >
            <dt className="text-foreground-secondary flex items-center gap-2 text-sm font-medium">
              <span
                aria-hidden="true"
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ background: x.mark }}
              />
              Risco {x.label.toLowerCase()}
            </dt>
            <dd className="text-foreground mt-0.5 text-2xl font-bold tabular-nums">
              {carregando ? (
                <Skeleton className="h-7 w-14" />
              ) : x.n === null ? (
                <span className="text-foreground-muted text-base font-medium">
                  Não classificado
                </span>
              ) : (
                formatInteger(x.n)
              )}
              {x.n !== null && total > 0 ? (
                <span className="text-foreground-muted ml-1.5 text-xs font-medium">
                  {formatPercent((x.n / total) * 100)}
                </span>
              ) : null}
            </dd>
            <dd className="text-foreground-muted mt-1 text-xs leading-snug">{x.description}</dd>
          </button>
        ))}
      </dl>
    </section>
  )
}
