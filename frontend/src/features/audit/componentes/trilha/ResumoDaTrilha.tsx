import { Skeleton } from '@/components/ui/skeleton'
import { RESULTADOS, type Resultado } from '@/features/audit/hooks/useTrilha'
import { cn } from '@/utils/cn'

export const TOM_DO_RESULTADO: Record<Resultado, { rotulo: string; barra: string; selo: string }> =
  {
    sucesso: {
      rotulo: 'Autorizadas',
      barra: 'bg-status-good',
      selo: 'bg-tint-good text-tint-good-fg',
    },
    negado: {
      rotulo: 'Negadas',
      barra: 'bg-status-warning',
      selo: 'bg-tint-warning text-tint-warning-fg',
    },
    erro: {
      rotulo: 'Falhas',
      barra: 'bg-status-critical',
      selo: 'bg-tint-critical text-tint-critical-fg',
    },
  }

/**
 * O que a busca devolveu, numa faixa só: total, a proporção por resultado e a
 * contagem de cada um. Conta só os registros filtrados, não o histórico inteiro.
 */
export function ResumoDaTrilha({ contagem }: { contagem: Record<Resultado, number> | null }) {
  const total = contagem ? RESULTADOS.reduce((s, r) => s + contagem[r], 0) : 0

  return (
    <section
      aria-label="Resumo da busca"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex items-baseline gap-2">
        {contagem ? (
          <span className="font-display text-foreground text-3xl font-bold tabular-nums">
            {total}
          </span>
        ) : (
          <Skeleton className="h-9 w-14" />
        )}
        <span className="text-foreground-secondary text-sm">
          {total === 1 ? 'ação registrada na busca' : 'ações registradas na busca'}
        </span>
      </div>

      {contagem && total > 0 ? (
        <div
          className="bg-surface-sunken mt-4 flex h-2 overflow-hidden rounded-full"
          aria-hidden="true"
        >
          {RESULTADOS.map((r) =>
            contagem[r] > 0 ? (
              <div
                key={r}
                className={TOM_DO_RESULTADO[r].barra}
                style={{ width: `${(contagem[r] / total) * 100}%` }}
              />
            ) : null,
          )}
        </div>
      ) : null}

      <dl className="mt-4 grid grid-cols-3 gap-2">
        {RESULTADOS.map((r) => (
          <div key={r} className="bg-surface-alt rounded-lg px-3 py-2">
            <dt className="text-foreground-secondary flex items-center gap-1.5 text-xs">
              <span
                className={cn('size-2 shrink-0 rounded-full', TOM_DO_RESULTADO[r].barra)}
                aria-hidden="true"
              />
              {TOM_DO_RESULTADO[r].rotulo}
            </dt>
            <dd className="text-foreground mt-0.5 text-lg font-semibold tabular-nums">
              {contagem ? contagem[r] : <Skeleton className="h-6 w-8" />}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
