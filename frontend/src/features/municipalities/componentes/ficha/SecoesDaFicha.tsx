import { Table } from '@/components/ui/table'
import { useState } from 'react'
import { CalendarRange } from 'lucide-react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { ComparisonChart } from '@/components/charts/ComparisonChart'
import { PredictionChart } from '@/components/charts/PredictionChart'
import { Pictograma, coresPorSexo } from '@/components/data/Pictograma'
import { PredictionCard } from '@/components/data/PredictionCard'
import { RiskBadge } from '@/components/data/RiskBadge'
import { EmptyState } from '@/components/layout/EmptyState'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COVERAGE_TOKEN, seriesToken } from '@/constants/chartColors'
import type { AnalysisContext } from '@/features/assistant/types'
import { cn } from '@/utils/cn'
import { formatDateRange, formatInteger, formatPercent } from '@/utils/format'

import type { MunicipalityDetail } from '@/types/domain'

const ABAS = [
  { value: 'visao-geral', label: 'Visão Geral' },
  { value: 'cobertura', label: 'Cobertura' },
  { value: 'predicao', label: 'Predição' },
  { value: 'demografia', label: 'Demografia' },
  { value: 'risco', label: 'Risco' },
  { value: 'campanhas', label: 'Campanhas' },
] as const

const JANELAS = [
  { anos: 5, rotulo: '5 anos' },
  { anos: 10, rotulo: '10 anos' },
  { anos: 0, rotulo: 'Tudo' },
] as const

const SERIE = [
  { label: 'Observado', color: COVERAGE_TOKEN },
  { label: 'Previsto', color: COVERAGE_TOKEN, dashed: true },
]

/** O valor socioeconômico com a unidade que a API mandou ("R$ 58.200", "0,805", "12%"). */
const comUnidade = (v: number | null, unidade?: string) =>
  v === null
    ? 'Sem dado'
    : `${unidade === 'R$' ? 'R$ ' : ''}${v.toLocaleString('pt-BR')}${unidade === '%' ? '%' : ''}`

/** As seis seções da ficha em abas roláveis de 44 px; só a aberta é montada. */
export function SecoesDaFicha({
  municipio,
  contexto,
}: {
  municipio: MunicipalityDetail
  contexto: AnalysisContext
}) {
  const [janela, setJanela] = useState<number>(10)
  const periodo = `${municipio.coverageHistory[0]?.year ?? 'sem ano'} – ${municipio.coverageHistory.at(-1)?.year ?? 'sem ano'}`
  const serie = [...municipio.coverageHistory, ...municipio.predictionSeries]
  const historico =
    janela === 0 ? municipio.coverageHistory : municipio.coverageHistory.slice(-janela)
  const fonte = { source: municipio.source, sourceUrl: municipio.sourceUrl }
  const d = municipio.demographics

  const tabelaDaSerie = (
    <Table>
      <caption>Cobertura de {municipio.name} por ano</caption>
      <thead>
        <tr>
          <th scope="col">Ano</th>
          <th scope="col">Cobertura</th>
          <th scope="col">Origem</th>
        </tr>
      </thead>
      <tbody>
        {serie.map((p) => (
          <tr key={`${p.year}-${p.predicted}`}>
            <td>{p.year}</td>
            <td>{formatPercent(p.value, 'Sem dado')}</td>
            <td>{p.predicted ? 'Previsto' : 'Observado'}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  )

  return (
    <Tabs defaultValue="visao-geral">
      <TabsList className="hpv-scroll-hidden bg-surface-sunken h-auto w-full justify-start gap-1 overflow-x-auto overscroll-x-contain rounded-full p-1">
        {ABAS.map((a) => (
          <TabsTrigger
            key={a.value}
            value={a.value}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground min-h-11 flex-none rounded-full px-4 text-sm font-semibold sm:min-h-9"
          >
            {a.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent
        value="visao-geral"
        className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      >
        <ChartFrame
          {...fonte}
          title="Cobertura observada × prevista"
          description="Série completa do município: o que foi medido e o que o modelo estima para os períodos seguintes."
          unit="% da população-alvo"
          period={periodo}
          legend={SERIE}
          ariaDescription={`Gráfico de linha da cobertura vacinal de ${municipio.name}, com a série observada em traço contínuo e a estimativa em traço tracejado.`}
          analysis={{ ...contexto, kind: 'grafico', label: `Série de ${municipio.name}` }}
          dataTable={tabelaDaSerie}
          height={260}
        >
          <PredictionChart points={serie} />
        </ChartFrame>
        <ChartFrame
          {...fonte}
          title="Comparação regional"
          description="Cobertura do município frente ao estado, à região e ao país."
          unit="% da população-alvo"
          period={periodo}
          legend={municipio.regionalComparison.map((r, i) => ({
            label: r.label,
            color: seriesToken(i),
            shape: 'bar' as const,
          }))}
          ariaDescription={`Gráfico de barras comparando a cobertura de ${municipio.name} com o estado, a região e o Brasil.`}
          height={220}
        >
          <ComparisonChart
            entries={municipio.regionalComparison.map((r, i) => ({
              key: r.scope,
              label: r.label,
              value: r.coverage,
              seriesIndex: i,
            }))}
          />
        </ChartFrame>
      </TabsContent>

      <TabsContent value="cobertura" className="mt-4">
        <ChartFrame
          {...fonte}
          title="Cobertura por ano"
          description="Histórico de cobertura observada. Nenhuma estimativa entra nesta série."
          unit="% da população-alvo"
          period={`${historico[0]?.year ?? 'sem ano'} – ${historico.at(-1)?.year ?? 'sem ano'}`}
          legend={[{ label: 'Cobertura observada', color: COVERAGE_TOKEN, shape: 'area' }]}
          ariaDescription={`Gráfico da cobertura vacinal observada de ${municipio.name} por ano.`}
          isEmpty={historico.every((p) => p.value === null)}
          emptyTitle="Dados insuficientes para esta análise"
          emptyDescription="Não há cobertura observada registrada para este município no período."
          height={260}
          headerAction={
            <div
              role="radiogroup"
              aria-label="Período do histórico"
              className="bg-surface-sunken inline-flex rounded-lg p-0.5"
            >
              {JANELAS.map((j) => (
                <button
                  key={j.anos}
                  type="button"
                  role="radio"
                  aria-checked={janela === j.anos}
                  onClick={() => setJanela(j.anos)}
                  className={cn(
                    'min-h-11 rounded-md px-2.5 text-xs font-medium sm:min-h-8',
                    janela === j.anos
                      ? 'bg-surface text-foreground font-semibold shadow-xs'
                      : 'text-foreground-muted hover:text-foreground',
                  )}
                >
                  {j.rotulo}
                </button>
              ))}
            </div>
          }
        >
          <PredictionChart points={historico} />
        </ChartFrame>
      </TabsContent>

      <TabsContent
        value="predicao"
        className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
      >
        <PredictionCard
          scopeLabel={`${municipio.name} — ${municipio.uf}`}
          predicted={municipio.prediction}
          current={municipio.coverage}
          delta={
            municipio.prediction !== null && municipio.coverage !== null
              ? Math.round((municipio.prediction - municipio.coverage) * 10) / 10
              : null
          }
          horizonLabel="Horizonte de 3 anos"
          analysis={{ ...contexto, kind: 'predicao', label: `Predição de ${municipio.name}` }}
        />
        <ChartFrame
          {...fonte}
          title="Histórico e previsão"
          description="Onde a série observada termina e a estimativa começa."
          unit="% da população-alvo"
          period={periodo}
          legend={SERIE}
          ariaDescription={`Gráfico de linha com a série observada e a previsão de cobertura para ${municipio.name}.`}
          dataTable={tabelaDaSerie}
          height={260}
        >
          <PredictionChart points={serie} />
        </ChartFrame>
      </TabsContent>

      <TabsContent value="demografia" className="mt-4 space-y-4">
        {d ? (
          <>
            <dl className="border-border/70 bg-surface shadow-card grid grid-cols-2 gap-3 rounded-2xl border p-4 sm:grid-cols-3">
              <div>
                <dt className="text-foreground-muted text-xs">População</dt>
                <dd className="text-foreground text-xl font-bold tabular-nums">
                  {formatInteger(d.population, 'Sem dado')}
                </dd>
              </div>
              {d.socioeconomic?.slice(0, 2).map((s) => (
                <div key={s.label}>
                  <dt className="text-foreground-muted text-xs">{s.label}</dt>
                  <dd className="text-foreground text-xl font-bold tabular-nums">
                    {comUnidade(s.value, s.unit)}
                  </dd>
                </div>
              ))}
            </dl>
            <ChartFrame
              source="Estimativas populacionais"
              title="Divisão por sexo"
              description="Como a população residente se reparte entre os sexos registrados."
              unit="pessoas"
              period={periodo}
              legend={[]}
              ariaDescription={`Pictograma da divisão por sexo da população de ${municipio.name}.`}
              height="auto"
              isEmpty={!d.bySex?.some((s) => s.value)}
            >
              <Pictograma
                dados={d.bySex ?? []}
                cores={coresPorSexo(d.bySex ?? [])}
                unidade="pessoas residentes"
              />
            </ChartFrame>
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartFrame
                source="Estimativas populacionais"
                title="População por faixa etária"
                description="Distribuição da população residente segundo a faixa etária."
                unit="pessoas"
                period={periodo}
                legend={[{ label: 'População', color: seriesToken(0), shape: 'bar' }]}
                ariaDescription={`Gráfico de barras da população de ${municipio.name} por faixa etária.`}
                height={Math.max(160, (d.byAgeGroup?.length ?? 0) * 44)}
              >
                <CategoryBarChart
                  data={d.byAgeGroup ?? []}
                  unit="integer"
                  valueLabel="População"
                  horizontal
                />
              </ChartFrame>
              <ChartFrame
                source="Indicadores socioeconômicos"
                title="Escolaridade"
                description="Proporção da população por nível de escolaridade concluído."
                unit="% da população"
                period={periodo}
                legend={[{ label: 'Proporção', color: seriesToken(0), shape: 'bar' }]}
                ariaDescription={`Gráfico de barras da escolaridade da população de ${municipio.name}.`}
                height={Math.max(160, (d.schooling?.length ?? 0) * 44)}
              >
                <CategoryBarChart
                  data={d.schooling ?? []}
                  unit="percent"
                  valueLabel="Proporção"
                  horizontal
                />
              </ChartFrame>
            </div>
          </>
        ) : (
          <EmptyState
            title="Dados insuficientes para esta análise"
            description="Não há informação demográfica disponível para este município."
          />
        )}
      </TabsContent>

      <TabsContent value="risco" className="mt-4">
        <section className="border-border/70 bg-surface shadow-card rounded-2xl border p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-foreground font-semibold">
                Por que este território recebeu esta classificação?
              </h3>
              <p className="text-foreground-secondary mt-1 text-sm">
                Indicadores que contribuíram para a classificação de risco atual.
              </p>
            </div>
            <RiskBadge level={municipio.risk} />
          </div>
          {(municipio.riskFactors?.length ?? 0) === 0 ? (
            <EmptyState
              compact
              className="mt-4"
              title="Classificação indisponível"
              description="Este município não possui dados suficientes para ser classificado."
            />
          ) : (
            <ul className="mt-4 space-y-3">
              {municipio.riskFactors.map((f) => (
                <li
                  key={f.label}
                  className={cn(
                    'border-l-2 pl-3',
                    f.direction === 'aumenta'
                      ? 'border-status-critical'
                      : f.direction === 'reduz'
                        ? 'border-status-good'
                        : 'border-border',
                  )}
                >
                  <p className="text-foreground text-sm font-medium">
                    {f.label}
                    <span className="text-foreground-muted ml-2 text-xs font-normal">
                      {f.direction === 'aumenta'
                        ? 'aumenta o risco'
                        : f.direction === 'reduz'
                          ? 'reduz o risco'
                          : 'neutro'}
                    </span>
                  </p>
                  <p className="text-foreground-secondary mt-0.5 text-sm">{f.description}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="border-border mt-4 border-t pt-4">
            <AIAnalysisButton
              variant="inline"
              context={{ ...contexto, kind: 'risco', label: `Risco de ${municipio.name}` }}
              draft={`Por que ${municipio.name} recebeu esta classificação de risco?`}
            />
          </div>
        </section>
      </TabsContent>

      <TabsContent value="campanhas" className="mt-4">
        {(municipio.campaigns?.length ?? 0) === 0 ? (
          <EmptyState
            icon={CalendarRange}
            title="Nenhuma campanha registrada"
            description="Não há campanhas de vacinação cadastradas para este município."
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {municipio.campaigns.map((c) => (
              <li
                key={c.id}
                className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
              >
                <p className="text-foreground font-semibold">{c.title}</p>
                <p className="text-foreground-secondary mt-1 text-sm">
                  {formatDateRange(c.startsAt, c.endsAt)}
                </p>
                <p className="text-foreground-muted mt-1 flex flex-wrap justify-between gap-2 text-xs">
                  <span>{c.location}</span>
                  <span className="capitalize">{c.status.replace('-', ' ')}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
    </Tabs>
  )
}
