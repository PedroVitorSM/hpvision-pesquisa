import { ResponsiveTable } from '@/components/layout/ResponsiveTable'
import type { ValorDoTerritorio } from '@/components/map/MapaCoropletico'
import { corDoValor, type IndicadorOpcao } from '@/features/map/indicadores'

/**
 * No nível Brasil, a lista são os 27 estados (e não 5.571 municípios em ordem alfabética):
 * do que pede mais atenção ao que está melhor. Clicar abre os municípios do estado.
 */
export function TabelaDosEstados({
  estados,
  indicador,
  cortes,
  maiorEMelhor,
  fmt,
  onAbrir,
}: {
  estados: ValorDoTerritorio[]
  indicador: IndicadorOpcao
  cortes: number[]
  maiorEMelhor: boolean
  fmt: (v: number | null) => string
  onAbrir: (id: string) => void
}) {
  const linhas = [...estados].sort((a, b) => {
    if (a.value === null || b.value === null)
      return a.value === b.value ? a.name.localeCompare(b.name, 'pt-BR') : a.value === null ? 1 : -1
    return maiorEMelhor ? a.value - b.value : b.value - a.value
  })
  return (
    <section aria-labelledby="estados-titulo" className="space-y-3">
      <div>
        <h2 id="estados-titulo" className="text-foreground font-semibold">
          Ranking dos estados · {indicador.label.toLowerCase()}
        </h2>
        <p className="text-foreground-muted text-xs">
          Do que pede mais atenção ao que está melhor. Escolha um estado para ver os municípios.
        </p>
      </div>
      <ResponsiveTable
        rows={linhas}
        rowKey={(l) => l.id}
        caption={`${indicador.label} por estado`}
        onRowClick={(l) => onAbrir(l.id)}
        columns={[
          { id: 'nome', header: 'Estado', role: 'titulo', cell: (l) => l.name },
          {
            id: 'valor',
            header: indicador.label,
            numeric: true,
            cell: (l) => (
              <span className="inline-flex items-center gap-2">
                <span
                  className="size-3 shrink-0 rounded"
                  style={{ backgroundColor: corDoValor(l.value, cortes) }}
                  aria-hidden="true"
                />
                {fmt(l.value)}
              </span>
            ),
          },
          {
            id: 'medidos',
            header: 'Municípios medidos',
            numeric: true,
            hideOnCard: true,
            cell: (l) => l.detail?.find((d) => d.label === 'Municípios medidos')?.value ?? '—',
          },
        ]}
      />
    </section>
  )
}
