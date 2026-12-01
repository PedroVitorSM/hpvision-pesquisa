import { Table } from '@/components/ui/table'
import type { ReactNode } from 'react'

import { Cobertura } from '@/components/data/Cobertura'
import { PredictionBadge } from '@/components/data/PredictionBadge'
import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { seriesToken } from '@/constants/chartColors'
import { formatInteger, formatPercent } from '@/utils/format'

import type { MunicipalityDetail } from '@/types/domain'

/** Um cartão por município, com a cor dele: cobertura, predição, risco e tendência. */
export function CartoesDoConfronto({
  municipios,
  corDe,
}: {
  municipios: MunicipalityDetail[]
  corDe: (id: string) => number
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {municipios.map((m) => (
        <article
          key={m.id}
          className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
        >
          <h3 className="text-foreground flex items-center gap-2 text-lg font-bold">
            <span
              aria-hidden="true"
              className="inline-block size-2.5 shrink-0 rounded-full"
              style={{ background: seriesToken(corDe(m.id)) }}
            />
            <span className="truncate">{m.name}</span>
          </h3>
          <p className="text-foreground-secondary text-sm">{m.ufName}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-foreground-muted text-xs">Cobertura</dt>
              <dd className="text-foreground text-2xl font-bold tabular-nums">
                <Cobertura value={m.coverage} />
              </dd>
            </div>
            <div>
              <dt className="text-foreground-muted flex flex-wrap items-center gap-1 text-xs">
                Predição <PredictionBadge />
              </dt>
              <dd className="text-foreground text-2xl font-bold tabular-nums">
                {formatPercent(m.prediction, 'Sem dado')}
              </dd>
            </div>
          </dl>
          <div className="border-border mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <RiskBadge level={m.risk} size="sm" />
            <TrendIndicator trend={m.trend} />
          </div>
        </article>
      ))}
    </div>
  )
}

const LINHAS: { rotulo: string; valor: (m: MunicipalityDetail) => ReactNode }[] = [
  { rotulo: 'Cobertura', valor: (m) => <Cobertura value={m.coverage} /> },
  { rotulo: 'Predição', valor: (m) => formatPercent(m.prediction, 'Sem dado') },
  { rotulo: 'População-alvo', valor: (m) => formatInteger(m.targetPopulation, 'Sem dado') },
  { rotulo: 'Tendência', valor: (m) => <TrendIndicator trend={m.trend} /> },
  { rotulo: 'Risco', valor: (m) => <RiskBadge level={m.risk} size="sm" /> },
]

/**
 * Indicador por linha, município por coluna. No celular a tabela rola de lado
 * dentro do próprio bloco, com a coluna do indicador presa à esquerda.
 */
export function TabelaDoConfronto({ municipios }: { municipios: MunicipalityDetail[] }) {
  return (
    <div className="border-border/70 bg-surface shadow-card overflow-x-auto overscroll-x-contain rounded-2xl border">
      <Table className="w-full min-w-max text-sm">
        <caption className="sr-only">Indicadores dos municípios em comparação</caption>
        <thead>
          <tr className="bg-surface-alt text-foreground-secondary text-xs font-semibold">
            <th scope="col" className="bg-surface-alt sticky left-0 px-4 py-3 text-left">
              Indicador
            </th>
            {municipios.map((m) => (
              <th key={m.id} scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                {m.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {LINHAS.map((l) => (
            <tr key={l.rotulo}>
              <th
                scope="row"
                className="bg-surface text-foreground sticky left-0 px-4 py-3 text-left font-medium whitespace-nowrap"
              >
                {l.rotulo}
              </th>
              {municipios.map((m) => (
                <td key={m.id} className="px-4 py-3 text-right tabular-nums">
                  <span className="inline-flex justify-end">{l.valor(m)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}
