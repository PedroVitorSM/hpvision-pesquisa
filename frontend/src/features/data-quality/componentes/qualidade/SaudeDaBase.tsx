import { Skeleton } from '@/components/ui/skeleton'
import { formatInteger, formatPercent } from '@/utils/format'

import type { DataQuality } from '@/types/operations'

const FAIXAS = [
  { chave: 'valid', rotulo: 'Registros válidos', cor: 'bg-status-good' },
  { chave: 'missing', rotulo: 'Ausentes', cor: 'bg-status-warning' },
  { chave: 'duplicated', rotulo: 'Duplicados', cor: 'bg-series-7' },
  { chave: 'inconsistent', rotulo: 'Inconsistentes', cor: 'bg-status-serious' },
  { chave: 'rejected', rotulo: 'Rejeitados', cor: 'bg-status-critical' },
] as const

/**
 * A base inteira numa faixa só: quanto passa na validação e de que é feito o
 * resto. A cor sempre acompanha o rótulo e o número na legenda.
 */
export function SaudeDaBase({
  dados,
  carregando,
}: {
  dados: DataQuality | undefined
  carregando: boolean
}) {
  const taxa = dados && dados.total > 0 ? (dados.valid / dados.total) * 100 : null

  return (
    <section
      aria-labelledby="saude-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="saude-titulo"
            className="text-foreground-secondary text-xs font-semibold tracking-wider uppercase"
          >
            Saúde da base
          </h2>
          {carregando ? (
            <Skeleton className="mt-2 h-12 w-40" />
          ) : (
            <p className="font-display text-foreground mt-1 text-5xl leading-none font-bold tabular-nums">
              {taxa === null ? '—' : formatPercent(taxa)}
            </p>
          )}
          <p className="text-small text-foreground-secondary mt-2">
            dos registros avaliados passam nas regras de validação
          </p>
        </div>
      </div>

      <div
        className="bg-surface-sunken mt-6 flex h-3 w-full overflow-hidden rounded-full"
        aria-hidden="true"
      >
        {dados && dados.total > 0
          ? FAIXAS.map((f) =>
              dados[f.chave] > 0 ? (
                <span
                  key={f.chave}
                  className={f.cor}
                  style={{ width: `${(dados[f.chave] / dados.total) * 100}%` }}
                />
              ) : null,
            )
          : null}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
        {FAIXAS.map((f) => (
          <div key={f.chave}>
            <dt className="text-small text-foreground-secondary flex items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-sm ${f.cor}`} aria-hidden="true" />
              {f.rotulo}
            </dt>
            <dd className="text-foreground mt-1 text-xl font-semibold tabular-nums">
              {carregando ? (
                <Skeleton className="h-6 w-20" />
              ) : dados ? (
                formatInteger(dados[f.chave])
              ) : (
                '—'
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
