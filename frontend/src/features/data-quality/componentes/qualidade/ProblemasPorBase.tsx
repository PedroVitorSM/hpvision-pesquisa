import { ListChecks } from 'lucide-react'

import { EmptyState } from '@/components/layout/EmptyState'
import { Skeleton } from '@/components/ui/skeleton'
import { formatInteger } from '@/utils/format'

import type { DataQuality } from '@/types/operations'

type Problema = DataQuality['issues'][number]

/** Junta os problemas por base de origem, a base com mais registros primeiro. */
function agruparPorBase(problemas: Problema[]) {
  const mapa = new Map<string, Problema[]>()
  for (const p of problemas) mapa.set(p.source, [...(mapa.get(p.source) ?? []), p])
  return [...mapa.entries()]
    .map(([base, itens]) => ({
      base,
      itens: [...itens].sort((a, b) => b.records - a.records),
      total: itens.reduce((s, i) => s + i.records, 0),
    }))
    .sort((a, b) => b.total - a.total)
}

/**
 * Onde estão os problemas: um bloco por base, com cada campo, o tipo de falha
 * e quantos registros ela atinge. A base no topo é a que pede conversa.
 */
export function ProblemasPorBase({
  problemas,
  carregando,
}: {
  problemas: Problema[]
  carregando: boolean
}) {
  const grupos = agruparPorBase(problemas)
  return (
    <section aria-labelledby="problemas-titulo" className="space-y-4">
      <div className="max-w-2xl">
        <h2 id="problemas-titulo" className="text-foreground text-h3 font-semibold">
          Onde estão os problemas
        </h2>
        <p className="text-body-sm text-foreground-secondary mt-1">
          Campos com maior volume de registros problemáticos, por base de origem. A base que aparece
          no topo é a que precisa de conversa, não de filtro.
        </p>
      </div>

      {carregando ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : grupos.length === 0 ? (
        <EmptyState
          compact
          icon={ListChecks}
          title="Nenhum campo com problema registrado"
          description="A última verificação não apontou campos com registros problemáticos."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {grupos.map((g) => (
            <article
              key={g.base}
              className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
            >
              <header className="border-border flex items-baseline justify-between gap-3 border-b px-5 py-3.5">
                <h3 className="text-foreground font-semibold">{g.base}</h3>
                <span className="text-small text-foreground-secondary tabular-nums">
                  {formatInteger(g.total)} registros
                </span>
              </header>
              <ul className="divide-border divide-y">
                {g.itens.map((p) => (
                  <li
                    key={`${p.field}-${p.kind}`}
                    className="flex items-center justify-between gap-4 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <code className="bg-surface-alt text-foreground rounded px-1.5 py-0.5 font-mono text-xs">
                        {p.field}
                      </code>
                      <p className="text-small text-foreground-secondary mt-1">{p.kind}</p>
                    </div>
                    <span className="text-foreground shrink-0 font-semibold tabular-nums">
                      {formatInteger(p.records)}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
