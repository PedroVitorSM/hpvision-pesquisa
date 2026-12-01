import { useState } from 'react'
import { Cell, Pie, PieChart } from 'recharts'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { EmptyState } from '@/components/layout/EmptyState'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { RISK_META, RISK_ORDER } from '@/constants/risk'
import { formatInteger, formatPercent } from '@/utils/format'

import type { DashboardSummary } from '@/types/domain'

/**
 * Quantos municípios em cada nível de risco: uma barra empilhada e a lista
 * com número e parte de cada nível. Cabe em 390 px sem gráfico circular.
 */
export function Risco({
  resumo,
  carregando,
}: {
  resumo: DashboardSummary | undefined
  carregando: boolean
}) {
  const [ativo, setAtivo] = useState<(typeof RISK_ORDER)[number] | null>(null)
  const niveis = RISK_ORDER.map((nivel) => ({
    nivel,
    ...RISK_META[nivel],
    n: resumo?.riskDistribution?.find((d) => d.level === nivel)?.municipalities ?? 0,
  }))
  const total = niveis.reduce((s, x) => s + x.n, 0)

  return (
    <section
      aria-labelledby="risco-titulo"
      className="border-border/70 bg-surface shadow-card flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 id="risco-titulo" className="text-foreground text-base leading-6 font-semibold">
          Distribuição por risco
        </h2>
        {resumo ? (
          <div className="shrink-0">
            <AIAnalysisButton
              context={{
                kind: 'risco',
                label: 'Distribuição por risco',
                snapshot: { distribuicao: resumo.riskDistribution },
              }}
            />
          </div>
        ) : null}
      </div>

      <p className="text-foreground-secondary text-small mt-1 leading-relaxed">
        Municípios por nível de risco no recorte selecionado.
      </p>
      <div className="mt-5 flex flex-1 flex-col">
        {carregando ? (
          <div className="space-y-3">
            <Skeleton className="h-3 w-full rounded-full" />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        ) : total === 0 ? (
          <EmptyState
            compact
            title="Classificação de risco indisponível"
            description="A distribuição por risco aparece quando os critérios de classificação estiverem definidos para os filtros selecionados."
          />
        ) : (
          <>
            <div
              role="img"
              aria-label={`${formatInteger(total)} municípios classificados`}
              className="relative mx-auto size-44"
            >
              <PieChart width={176} height={176}>
                <Pie
                  data={niveis.filter((x) => x.n > 0)}
                  dataKey="n"
                  nameKey="label"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                  cornerRadius={6}
                  stroke="none"
                  animationDuration={900}
                  onMouseEnter={(_, i) => setAtivo(niveis.filter((x) => x.n > 0)[i]?.nivel ?? null)}
                  onMouseLeave={() => setAtivo(null)}
                >
                  {niveis
                    .filter((x) => x.n > 0)
                    .map((x) => (
                      <Cell
                        key={x.nivel}
                        fill={x.mark}
                        fillOpacity={ativo && ativo !== x.nivel ? 0.3 : 1}
                        style={{ transition: 'fill-opacity 0.2s ease', cursor: 'pointer' }}
                      />
                    ))}
                </Pie>
              </PieChart>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-micro text-foreground-muted">
                  {ativo ? RISK_META[ativo].label : 'Total'}
                </span>
                <span className="text-foreground text-xl font-bold tabular-nums">
                  {formatInteger(ativo ? (niveis.find((x) => x.nivel === ativo)?.n ?? 0) : total)}
                </span>
                {ativo ? (
                  <span className="text-foreground-muted text-micro tabular-nums">
                    {formatPercent(((niveis.find((x) => x.nivel === ativo)?.n ?? 0) / total) * 100)}
                  </span>
                ) : null}
              </div>
            </div>
            <dl className="divide-border mt-4 divide-y text-sm">
              {niveis.map((x) => (
                <div
                  key={x.nivel}
                  tabIndex={0}
                  onMouseEnter={() => setAtivo(x.nivel)}
                  onMouseLeave={() => setAtivo(null)}
                  onFocus={() => setAtivo(x.nivel)}
                  onBlur={() => setAtivo(null)}
                  className={`focus-visible:ring-ring -mx-2 flex items-center gap-2 rounded-lg px-2 py-2 transition-colors outline-none focus-visible:ring-2 ${
                    ativo === x.nivel ? 'bg-accent' : ''
                  }`}
                >
                  <dt className="text-foreground-secondary flex flex-1 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: x.mark }}
                      aria-hidden="true"
                    />
                    {x.label}
                  </dt>
                  <dd className="text-foreground font-semibold tabular-nums">
                    {formatInteger(x.n)}
                  </dd>
                  <dd className="text-foreground-muted w-14 text-right text-xs tabular-nums">
                    {formatPercent((x.n / total) * 100)}
                  </dd>
                </div>
              ))}
            </dl>
            <Link
              to="/risco"
              className="text-foreground-secondary hover:text-foreground mt-4 self-start text-xs font-medium underline-offset-4 hover:underline"
            >
              Abrir análise de risco
            </Link>
          </>
        )}
      </div>
    </section>
  )
}
