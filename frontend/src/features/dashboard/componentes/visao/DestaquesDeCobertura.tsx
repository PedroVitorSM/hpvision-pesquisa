import { useMemo } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { somarPorEstado, useValoresDoMapa } from '@/features/map/agregacao'
import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { formatPercent } from '@/utils/format'

const NA_LISTA = 8

/**
 * Quem está melhor: as UFs com maior cobertura (ou os municípios, quando há UF
 * no filtro). Fecha a coluna lateral da Visão Geral e é o oposto da lista do
 * mapa, que mostra os menores — os dois juntos dão as duas pontas do recorte.
 */
export function DestaquesDeCobertura() {
  const { data, isPending } = useValoresDoMapa('cobertura-atual')
  const { uf } = useAppliedFilters()

  const maiores = useMemo(() => {
    const territorios = uf
      ? (data?.items
          .filter((i) => i.uf === uf)
          .map((i) => ({ id: i.municipalityId, name: i.name, value: i.value })) ?? [])
      : somarPorEstado(data?.items ?? [], 'cobertura-atual')
    return territorios
      .filter((t): t is typeof t & { value: number } => t.value != null)
      .sort((a, b) => b.value - a.value)
      .slice(0, NA_LISTA)
  }, [data, uf])

  return (
    <section
      aria-labelledby="destaques-titulo"
      className="border-border/70 bg-surface shadow-card flex min-w-0 flex-col self-start rounded-2xl border p-4 sm:p-5"
    >
      <h2 id="destaques-titulo" className="text-foreground text-lg font-semibold">
        {uf ? 'Municípios com maior cobertura' : 'UFs com maior cobertura'}
      </h2>
      <p className="text-foreground-muted mt-1 text-sm leading-relaxed">
        As melhores posições do recorte, para comparar com as menores no mapa.
      </p>

      {isPending ? (
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : (
        <ol className="mt-4 flex flex-col gap-4">
          {maiores.map((t, i) => (
            <li key={t.id} className="min-w-0">
              <div className="flex items-baseline gap-3 text-sm">
                <span className="text-foreground-muted w-4 tabular-nums">{i + 1}</span>
                <span className="text-foreground min-w-0 flex-1 truncate">{t.name}</span>
                <span className="text-foreground font-semibold tabular-nums">
                  {formatPercent(t.value)}
                </span>
              </div>
              <div className="bg-surface-sunken mt-1.5 ml-7 h-1.5 overflow-hidden rounded-full">
                <div
                  className="from-destaque-claro to-destaque h-full rounded-full bg-gradient-to-r"
                  style={{ width: `${Math.max(0, Math.min(100, t.value))}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
