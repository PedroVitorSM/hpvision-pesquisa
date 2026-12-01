import { useId, useMemo } from 'react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  AXIS_PROPS,
  ChartTooltip,
  GRID_PROPS,
  type DicaProps,
  ResponsiveChart,
  TooltipRow,
} from '@/components/charts/ChartFrame'
import { COVERAGE_TOKEN } from '@/constants/chartColors'
import { formatPercent } from '@/utils/format'
import { coverageDomain, splitObservedPredicted } from '@/utils/series'

import type { CoveragePoint } from '@/types/domain'

const PONTO = { r: 3, strokeWidth: 0, fill: COVERAGE_TOKEN }
const PONTO_ATIVO = { r: 5, stroke: 'var(--hpv-chart-surface)', strokeWidth: 2 }

/** Na junção, o ano é observado: a dica mostra o observado e cala o previsto. */
function Dica({ active, label, payload }: DicaProps) {
  if (!active || !payload?.length) return null
  const observado = payload.find((item) => item.dataKey === 'observado')
  const previsto = payload.find((item) => item.dataKey === 'previsto')
  const temObservado = observado?.value !== null && observado?.value !== undefined
  const soPrevisto = !temObservado && previsto?.value !== null && previsto?.value !== undefined

  return (
    <ChartTooltip title={String(label)}>
      {temObservado ? (
        <TooltipRow
          color={COVERAGE_TOKEN}
          label="Cobertura observada"
          value={formatPercent((observado?.value as number | undefined) ?? null)}
        />
      ) : null}
      {soPrevisto ? (
        <TooltipRow
          color={COVERAGE_TOKEN}
          dashed
          label="Cobertura prevista"
          value={formatPercent((previsto?.value as number | undefined) ?? null)}
        />
      ) : null}
    </ChartTooltip>
  )
}

/**
 * Série observada e prevista — `S` de `PredictionChart-CPzSh8Sd.js`.
 *
 * Mesma cor, traço diferente: é a mesma entidade, o que muda é a certeza. O
 * observado ganha a área em degradê do CREMAC (decisão 013); o previsto fica só
 * no traço, para a estimativa não pesar como dado. A meta, quando há, é uma
 * linha pontilhada discreta.
 */
export function PredictionChart({
  points,
  target,
}: {
  points: CoveragePoint[]
  target?: number | null
}) {
  const dados = useMemo(() => splitObservedPredicted(points), [points])
  const degrade = `hpv-area-${useId().replace(/:/g, '')}`
  const dominio = useMemo(
    () =>
      coverageDomain([...points.map((ponto) => ponto.value), ...(target == null ? [] : [target])]),
    [points, target],
  )

  return (
    <ResponsiveChart>
      <ComposedChart data={dados} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id={degrade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--hpv-destaque-claro)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--hpv-destaque-claro)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey="year" {...AXIS_PROPS} />
        <YAxis domain={dominio} tickFormatter={(valor: number) => `${valor}%`} {...AXIS_PROPS} />
        {target == null ? null : (
          <ReferenceLine
            y={target}
            stroke="var(--hpv-fg-muted)"
            strokeDasharray="2 4"
            label={{
              value: `Meta ${target}%`,
              position: 'insideTopRight',
              fill: 'var(--hpv-fg-muted)',
              fontSize: 11,
            }}
          />
        )}
        <Tooltip
          content={<Dica />}
          cursor={{ stroke: 'var(--hpv-chart-axis)' }}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="observado"
          stroke={COVERAGE_TOKEN}
          strokeWidth={2}
          fill={`url(#${degrade})`}
          dot={PONTO}
          activeDot={PONTO_ATIVO}
          connectNulls={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="previsto"
          stroke={COVERAGE_TOKEN}
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={PONTO}
          activeDot={PONTO_ATIVO}
          connectNulls={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveChart>
  )
}
