import { formatInteger, formatPercent } from '@/utils/format'

import type { CoverageBreakdown } from '@/types/operations'

/** "12,3 p.p." que faltam para a meta; "Na meta" quando passou; nada quando falta um dos lados. */
export function distanciaDaMeta(r: Pick<CoverageBreakdown, 'coverage' | 'target'>): string | null {
  if (r.coverage === null || r.target === null) return null
  const d = r.target - r.coverage
  return d <= 0 ? 'Na meta' : `${d.toFixed(1).replace('.', ',')} p.p.`
}

/**
 * Cobertura, distância da meta e população-alvo por recorte. Uma lista só:
 * no celular cada linha empilha (nome e cobertura em cima, o resto embaixo);
 * a partir de `md` vira quatro colunas alinhadas com o cabeçalho.
 */
export function ListaDeRecorte({
  linhas,
  rotulo,
}: {
  linhas: CoverageBreakdown[]
  rotulo: string
}) {
  const grade =
    'md:grid md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] md:items-center md:gap-4'
  return (
    <div
      role="table"
      aria-label={`Cobertura por ${rotulo.toLowerCase()}`}
      className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
    >
      <div
        role="row"
        className={`border-border bg-surface-alt text-foreground-muted hidden border-b px-5 py-2.5 text-xs font-semibold ${grade}`}
      >
        <span role="columnheader">{rotulo}</span>
        <span role="columnheader" className="text-right">
          Cobertura
        </span>
        <span role="columnheader" className="text-right">
          Distância da meta
        </span>
        <span role="columnheader" className="text-right">
          População-alvo
        </span>
      </div>
      {linhas.map((r) => (
        <div
          role="row"
          key={r.label}
          className={`border-border border-b px-4 py-3 last:border-b-0 md:px-5 ${grade}`}
        >
          <div className="flex items-baseline justify-between gap-3 md:contents">
            <span role="cell" className="text-foreground font-semibold">
              {r.label}
            </span>
            <span role="cell" className="text-foreground font-semibold tabular-nums md:text-right">
              {formatPercent(r.coverage, 'Sem dado')}
            </span>
          </div>
          <div className="text-foreground-secondary mt-1 flex justify-between gap-3 text-xs tabular-nums md:contents md:text-sm">
            <span role="cell" className="md:text-right">
              <span className="md:hidden">Até a meta: </span>
              {distanciaDaMeta(r) ?? 'Sem dado'}
            </span>
            <span role="cell" className="md:text-right">
              {formatInteger(r.population, 'Sem dado')}
              <span className="md:hidden"> pessoas</span>
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
