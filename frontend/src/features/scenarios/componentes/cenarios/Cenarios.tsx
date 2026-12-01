import { Table } from '@/components/ui/table'
import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'

import {
  AXIS_PROPS,
  ChartTooltip,
  GRID_PROPS,
  type DicaProps,
  ResponsiveChart,
  TooltipRow,
} from '@/components/charts/ChartFrame'
import { seriesToken } from '@/constants/chartColors'
import { formatPercent } from '@/utils/format'
import { coverageDomain } from '@/utils/series'

import type { ScenarioPoint } from '@/types/domain'

type Chave = 'base' | 'moderado' | 'intensivo'
export const CENARIOS: { chave: Chave; rotulo: string; cor: number }[] = [
  { chave: 'base', rotulo: 'Base', cor: 0 },
  { chave: 'moderado', rotulo: 'Moderado', cor: 1 },
  { chave: 'intensivo', rotulo: 'Intensivo', cor: 2 },
]

/** O primeiro ano em que o cenário alcança a meta; `null` se não alcança no horizonte. */
export function anoQueAtinge(serie: ScenarioPoint[], chave: Chave, meta: number): number | null {
  return serie.find((p) => p[chave] >= meta)?.year ?? null
}

/**
 * Um cartão por cenário: a premissa, onde ele chega no fim do horizonte e se
 * (e quando) alcança a meta. É a leitura que o gráfico pede, já respondida.
 */
export function ChegadaDosCenarios({
  premissas,
  serie,
  meta,
}: {
  premissas: { id: string; label: string; description: string }[]
  serie: ScenarioPoint[]
  meta: number
}) {
  const ultimo = serie.at(-1)
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {premissas.map((p, i) => {
        const c = CENARIOS.find((x) => x.chave === p.id) ?? CENARIOS[i] ?? CENARIOS[0]!
        const ano = anoQueAtinge(serie, c.chave, meta)
        return (
          <article
            key={p.id}
            className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
          >
            <h3 className="text-foreground flex items-center gap-2 font-semibold">
              <span
                aria-hidden="true"
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ background: seriesToken(c.cor) }}
              />
              Cenário {p.label}
            </h3>
            <p className="text-foreground-secondary mt-1 text-sm text-pretty">{p.description}</p>
            {ultimo ? (
              <dl className="border-border mt-3 grid grid-cols-2 gap-2 border-t pt-3">
                <div>
                  <dt className="text-foreground-muted text-xs">Em {ultimo.year}</dt>
                  <dd className="text-foreground text-xl font-bold tabular-nums">
                    {formatPercent(ultimo[c.chave])}
                  </dd>
                </div>
                <div>
                  <dt className="text-foreground-muted text-xs">Meta de {meta}%</dt>
                  <dd
                    className={
                      ano
                        ? 'text-tint-good-fg text-sm font-semibold'
                        : 'text-foreground-secondary text-sm font-semibold'
                    }
                  >
                    {ano ? `alcançada em ${ano}` : 'não alcançada no horizonte'}
                  </dd>
                </div>
              </dl>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}

/** As três curvas tracejadas (todas projeção) e a linha da meta. */
export function CurvasDosCenarios({ serie, meta }: { serie: ScenarioPoint[]; meta: number }) {
  return (
    <ResponsiveChart>
      <LineChart data={serie} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey="year" {...AXIS_PROPS} />
        <YAxis
          domain={coverageDomain([
            meta,
            ...serie.flatMap((p) => [p.base, p.moderado, p.intensivo]),
          ])}
          tickFormatter={(v: number) => `${v}%`}
          {...AXIS_PROPS}
        />
        <ReferenceLine
          y={meta}
          stroke="var(--color-foreground-muted)"
          strokeDasharray="4 4"
          label={{
            value: `Meta ${meta}%`,
            position: 'insideTopRight',
            fill: 'var(--color-foreground-muted)',
            fontSize: 11,
          }}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={{ stroke: 'var(--color-border)' }}
          content={({ active, payload, label }: DicaProps) =>
            active && payload?.length ? (
              <ChartTooltip title={`${String(label)} — projeção`}>
                {CENARIOS.map((c) => {
                  const ponto = payload.find((x) => x.dataKey === c.chave)
                  return (
                    <TooltipRow
                      key={c.chave}
                      color={seriesToken(c.cor)}
                      label={`Cenário ${c.rotulo}`}
                      value={
                        typeof ponto?.value === 'number' ? formatPercent(ponto.value) : 'Sem dado'
                      }
                      dashed
                    />
                  )
                })}
              </ChartTooltip>
            ) : null
          }
        />
        {CENARIOS.map((c) => (
          <Line
            key={c.chave}
            type="monotone"
            dataKey={c.chave}
            stroke={seriesToken(c.cor)}
            strokeWidth={2}
            strokeDasharray="6 4"
            dot={{ r: 3, strokeWidth: 0, fill: seriesToken(c.cor) }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveChart>
  )
}

/** Ano a ano, os três cenários; cabe em 390 px (quatro colunas curtas). Todo valor é estimado. */
export function AnoAAno({ serie, meta }: { serie: ScenarioPoint[]; meta: number }) {
  return (
    <section
      aria-labelledby="ano-a-ano"
      className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
    >
      <header className="border-border border-b p-4">
        <h2 id="ano-a-ano" className="text-foreground font-semibold">
          Cobertura projetada por ano
        </h2>
        <p className="text-foreground-secondary mt-0.5 text-sm">
          Todos os valores são estimados. Meta de referência: {meta}%.
        </p>
      </header>
      <Table className="w-full text-sm">
        <thead>
          <tr className="bg-surface-alt text-foreground-secondary text-xs">
            <th scope="col" className="px-4 py-2.5 text-left font-semibold">
              Ano
            </th>
            {CENARIOS.map((c) => (
              <th key={c.chave} scope="col" className="px-3 py-2.5 text-right font-semibold">
                {c.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {serie.map((p) => (
            <tr key={p.year}>
              <th scope="row" className="text-foreground px-4 py-2.5 text-left font-medium">
                {p.year}
              </th>
              {CENARIOS.map((c) => (
                <td
                  key={c.chave}
                  className={
                    p[c.chave] >= meta
                      ? 'text-tint-good-fg px-3 py-2.5 text-right font-semibold tabular-nums'
                      : 'px-3 py-2.5 text-right tabular-nums'
                  }
                >
                  {formatPercent(p[c.chave])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </section>
  )
}
