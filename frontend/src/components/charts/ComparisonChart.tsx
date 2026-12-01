import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'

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

export interface ComparisonEntry {
  key: string
  label: string
  value: number | null
  /** Slot de cor da entidade — acompanha o município, não a posição. */
  seriesIndex: number
}

function Dica({ active, payload }: DicaProps) {
  const item = payload?.[0]?.payload as ComparisonEntry | undefined
  if (!active || !item) return null
  return (
    <ChartTooltip title={item.label}>
      <TooltipRow
        color={seriesToken(item.seriesIndex)}
        label="Cobertura"
        value={formatPercent(item.value)}
      />
    </ChartTooltip>
  )
}

/**
 * Cobertura lado a lado — `v` de `ComparisonChart-C80YlEFk.js`.
 *
 * Eixo fixo de 0 a 100%: comparar territórios com escala que se ajusta ao
 * maior valor exageraria diferença pequena.
 */
export function ComparisonChart({
  entries,
  layout = 'vertical',
}: {
  entries: ComparisonEntry[]
  layout?: 'vertical' | 'horizontal'
}) {
  const deitado = layout === 'vertical'
  const porcento = (valor: number) => `${valor}%`

  return (
    <ResponsiveChart>
      <BarChart
        data={entries}
        layout={deitado ? 'vertical' : 'horizontal'}
        margin={{ top: 8, right: 44, bottom: 0, left: deitado ? 8 : -12 }}
        barCategoryGap={10}
      >
        <CartesianGrid {...GRID_PROPS} vertical={deitado} horizontal={!deitado} />
        {deitado ? (
          <>
            <XAxis type="number" domain={[0, 100]} tickFormatter={porcento} {...AXIS_PROPS} />
            <YAxis type="category" dataKey="label" width={120} {...AXIS_PROPS} />
          </>
        ) : (
          <>
            <XAxis type="category" dataKey="label" {...AXIS_PROPS} />
            <YAxis type="number" domain={[0, 100]} tickFormatter={porcento} {...AXIS_PROPS} />
          </>
        )}
        <Tooltip
          content={<Dica />}
          cursor={{ fill: 'var(--hpv-surface-alt)' }}
          isAnimationActive={false}
        />
        <Bar dataKey="value" radius={4} isAnimationActive={false}>
          {entries.map((item) => (
            <Cell key={item.key} fill={seriesToken(item.seriesIndex)} />
          ))}
          <LabelList
            dataKey="value"
            position={deitado ? 'right' : 'top'}
            formatter={(valor: unknown) =>
              formatPercent(typeof valor === 'number' ? valor : null, '—')
            }
            style={{ fill: 'var(--hpv-fg)', fontSize: 12, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveChart>
  )
}
