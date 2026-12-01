import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'

import {
  AXIS_PROPS,
  ChartTooltip,
  GRID_PROPS,
  type DicaProps,
  ResponsiveChart,
  TooltipRow,
} from '@/components/charts/ChartFrame'
import { RISK_META, RISK_ORDER } from '@/constants/risk'
import { formatInteger } from '@/utils/format'

import type { RiskDistribution, RiskLevel } from '@/types/domain'

interface Faixa {
  level: RiskLevel
  label: string
  municipios: number
  color: string
}

function Dica({ active, payload }: DicaProps) {
  const faixa = payload?.[0]?.payload as Faixa | undefined
  if (!active || !faixa) return null
  return (
    <ChartTooltip title={`Risco ${faixa.label.toLowerCase()}`}>
      <TooltipRow label="Municípios" value={formatInteger(faixa.municipios)} />
    </ChartTooltip>
  )
}

/**
 * Municípios por nível de risco — `y` de `RiskDistributionChart-D8hc8ySB.js`.
 *
 * Os quatro níveis aparecem sempre, na ordem da escala; nível sem município
 * vira barra zero, porque aqui zero é uma contagem, não ausência de medida.
 */
export function RiskDistributionChart({ distribution }: { distribution: RiskDistribution[] }) {
  const faixas: Faixa[] = RISK_ORDER.map((level) => ({
    level,
    label: RISK_META[level].label,
    municipios: distribution.find((item) => item.level === level)?.municipalities ?? 0,
    color: RISK_META[level].mark,
  }))

  return (
    <ResponsiveChart>
      <BarChart data={faixas} margin={{ top: 20, right: 12, bottom: 0, left: -16 }}>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey="label" {...AXIS_PROPS} />
        <YAxis allowDecimals={false} {...AXIS_PROPS} />
        <Tooltip
          content={<Dica />}
          cursor={{ fill: 'var(--hpv-surface-alt)' }}
          isAnimationActive={false}
        />
        <Bar dataKey="municipios" radius={4} isAnimationActive={false}>
          {faixas.map((faixa) => (
            <Cell key={faixa.level} fill={faixa.color} />
          ))}
          <LabelList
            dataKey="municipios"
            position="top"
            formatter={(valor: unknown) =>
              formatInteger(typeof valor === 'number' ? valor : null, '—')
            }
            style={{ fill: 'var(--hpv-fg)', fontSize: 12, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveChart>
  )
}
