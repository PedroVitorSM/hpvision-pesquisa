import { Ruler } from 'lucide-react'

import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { seriesToken } from '@/constants/chartColors'
import { formatPercent } from '@/utils/format'

import type { DataQuality } from '@/types/operations'

/** A margem que a API declara. Sem medida municipal, a tela diz isso — não inventa uma. */
export function NotaDeMargem({ municipal, motivo }: { municipal: number | null; motivo: string }) {
  return (
    <section className="border-border/70 bg-surface shadow-card flex flex-col self-start rounded-2xl border p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Ruler className="text-foreground-muted size-4" aria-hidden="true" />
        <h2 className="text-foreground text-h3 font-semibold">Margem de erro</h2>
      </div>
      <p
        className={
          municipal === null
            ? 'text-foreground-secondary mt-3 text-lg font-medium'
            : 'font-display text-foreground mt-3 text-3xl font-bold tabular-nums'
        }
      >
        {municipal === null
          ? 'Não medida no nível municipal'
          : `± ${formatPercent(municipal).replace('%', '')} p.p.`}
      </p>
      <p className="text-body-sm text-foreground-secondary mt-3 leading-relaxed">{motivo}</p>
      <p className="text-body-sm text-foreground-secondary border-border mt-3 border-t pt-3 leading-relaxed">
        <span className="text-foreground font-medium">Onde a incerteza já é medida: </span>a lacuna
        vacinal traz, por município, um intervalo (de cerca de 75% a 135% do valor central) e uma
        confiabilidade alta, média, baixa ou indeterminada. Município indeterminado não entra em
        total nenhum, nem como zero.
      </p>
    </section>
  )
}

/** A proporção de válidos ano a ano; o período sai da própria série. */
export function SerieDeValidos({
  dados,
  carregando,
}: {
  dados: DataQuality | undefined
  carregando: boolean
}) {
  const serie = dados?.history ?? []
  return (
    <ChartFrame
      title="Registros válidos ao longo do tempo"
      description="Proporção de registros que passam nas regras de validação a cada ano de referência."
      unit="% dos registros"
      source="Processo de carga e validação"
      period={serie.length ? `${serie[0]!.period} – ${serie.at(-1)!.period}` : '—'}
      legend={[{ label: 'Registros válidos', color: seriesToken(0), shape: 'bar' }]}
      ariaDescription="Gráfico de barras da proporção anual de registros válidos."
      loading={carregando}
      isEmpty={!carregando && serie.length === 0}
      height={240}
    >
      <CategoryBarChart
        data={serie.map((p) => ({ label: p.period, value: p.validRate }))}
        unit="percent"
        valueLabel="Válidos"
      />
    </ChartFrame>
  )
}
