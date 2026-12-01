import { useCallback, useMemo } from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from 'recharts'

import {
  AXIS_PROPS,
  ChartTooltip,
  GRID_PROPS,
  type DicaProps,
  ResponsiveChart,
  TooltipRow,
} from '@/components/charts/ChartFrame'
import type { Categoria } from '@/components/charts/CategoryBarChart'
import { formatCompact, formatInteger } from '@/utils/format'

/**
 * Barras em cápsula sobre um trilho claro, com a linha e os pontos por cima —
 * o "Revenue Analytics" do shot Kitto. Mesma série nas barras e na linha; o
 * trilho vai até o maior valor, só para dar a medida.
 */
export function CapsuleLineChart({ data, valueLabel }: { data: Categoria[]; valueLabel: string }) {
  const pontos = useMemo(() => {
    const teto = Math.max(0, ...data.map((d) => d.value ?? 0))
    return data.map((d) => ({ ...d, teto }))
  }, [data])

  const dica = useCallback(
    ({ active, payload }: DicaProps) => {
      const item = payload?.[0]?.payload as Categoria | undefined
      if (!active || !item) return null
      return (
        <ChartTooltip title={item.label}>
          <TooltipRow
            color="var(--hpv-destaque)"
            label={valueLabel}
            value={formatInteger(item.value, '—')}
          />
        </ChartTooltip>
      )
    },
    [valueLabel],
  )

  return (
    <ResponsiveChart>
      <ComposedChart
        data={pontos}
        margin={{ top: 12, right: 12, bottom: 0, left: -12 }}
        barGap={-16}
      >
        <CartesianGrid {...GRID_PROPS} vertical={false} />
        <XAxis type="category" dataKey="label" {...AXIS_PROPS} />
        <YAxis type="number" tickFormatter={(v: number) => formatCompact(v)} {...AXIS_PROPS} />
        <Tooltip cursor={false} content={dica} isAnimationActive={false} />
        <Bar
          dataKey="teto"
          fill="var(--hpv-accent-soft)"
          barSize={16}
          radius={999}
          animationDuration={900}
          legendType="none"
        />
        <Bar
          dataKey="value"
          fill="var(--hpv-destaque)"
          barSize={16}
          radius={999}
          animationDuration={900}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke="var(--hpv-destaque-claro)"
          strokeWidth={1.5}
          dot={{
            r: 3,
            fill: 'var(--hpv-surface)',
            stroke: 'var(--hpv-destaque-claro)',
            strokeWidth: 1.5,
          }}
          animationDuration={900}
        />
      </ComposedChart>
    </ResponsiveChart>
  )
}
