import { useCallback, useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts'

import {
  AXIS_PROPS,
  ChartTooltip,
  GRID_PROPS,
  type DicaProps,
  ResponsiveChart,
  TooltipRow,
} from '@/components/charts/ChartFrame'
import { EmptyState } from '@/components/layout/EmptyState'
import { seriesToken } from '@/constants/chartColors'
import { formatCompact, formatInteger, formatPercent } from '@/utils/format'

export interface Categoria {
  label: string
  value: number | null
}

interface CategoryBarChartProps {
  data: Categoria[]
  unit: 'percent' | 'integer'
  /** Nome do valor na dica ("Cobertura", "Doses"…). */
  valueLabel: string
  seriesIndex?: number
  /** Barras deitadas, com o rótulo à esquerda. */
  horizontal?: boolean
  /** O que dizer quando TODAS as categorias vêm sem medida. */
  indisponivel?: { title: string; description: string }
}

/**
 * Barras por categoria — `S` de `CategoryBarChart-DqLbsowl.js`.
 *
 * Categoria sem medida não vira barra zero: fica sem barra e é listada embaixo
 * ("Sem medida nesta base: …"). Se nenhuma tem medida, o gráfico dá lugar ao
 * estado vazio.
 */
export function CategoryBarChart({
  data,
  unit,
  valueLabel,
  seriesIndex = 0,
  horizontal = false,
  indisponivel,
}: CategoryBarChartProps) {
  const cor = seriesToken(seriesIndex)
  const formatar = useCallback(
    (valor: number | null) =>
      unit === 'percent' ? formatPercent(valor, '—') : formatInteger(valor, '—'),
    [unit],
  )
  const dica = useMemo(
    () =>
      function Dica({ active, payload }: DicaProps) {
        const item = payload?.[0]?.payload as Categoria | undefined
        if (!active || !item) return null
        return (
          <ChartTooltip title={item.label}>
            <TooltipRow color={cor} label={valueLabel} value={formatar(item.value)} />
          </ChartTooltip>
        )
      },
    [cor, valueLabel, formatar],
  )

  const tudoVazio = data.length > 0 && data.every((item) => item.value === null)
  if (tudoVazio && indisponivel)
    return (
      <EmptyState
        compact
        className="h-full"
        title={indisponivel.title}
        description={indisponivel.description}
      />
    )

  const semMedida = tudoVazio
    ? []
    : data.filter((item) => item.value === null).map((item) => item.label)
  const marcarEixo = (valor: number) => (unit === 'percent' ? `${valor}%` : formatCompact(valor))

  const grafico = (
    <ResponsiveChart>
      <BarChart
        data={data}
        layout={horizontal ? 'vertical' : 'horizontal'}
        margin={{ top: 20, right: horizontal ? 48 : 12, bottom: 0, left: horizontal ? 8 : -12 }}
        barCategoryGap={12}
      >
        <CartesianGrid {...GRID_PROPS} vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tickFormatter={marcarEixo} {...AXIS_PROPS} />
            <YAxis type="category" dataKey="label" width={132} {...AXIS_PROPS} />
          </>
        ) : (
          <>
            <XAxis type="category" dataKey="label" {...AXIS_PROPS} />
            <YAxis type="number" tickFormatter={marcarEixo} {...AXIS_PROPS} />
          </>
        )}
        <Tooltip
          cursor={{ fill: 'var(--hpv-surface-alt)' }}
          content={dica}
          isAnimationActive={false}
        />
        <Bar dataKey="value" fill={cor} radius={4} isAnimationActive={false}>
          {/* Rótulo em cima só quando cabe: com mais de 6 barras em pé eles se atropelam no celular; a dica mostra o valor. */}
          {horizontal || data.length <= 6 ? (
            <LabelList
              dataKey="value"
              position={horizontal ? 'right' : 'top'}
              formatter={(valor: unknown) => formatar(typeof valor === 'number' ? valor : null)}
              style={{ fill: 'var(--hpv-fg)', fontSize: 12, fontWeight: 600 }}
            />
          ) : null}
        </Bar>
      </BarChart>
    </ResponsiveChart>
  )

  if (semMedida.length === 0) return grafico

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">{grafico}</div>
      <p className="text-micro text-foreground-muted mt-1.5 shrink-0">
        Sem medida nesta base: {semMedida.join(', ')}.
      </p>
    </div>
  )
}
