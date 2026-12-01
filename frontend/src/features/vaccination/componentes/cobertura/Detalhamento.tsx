import { Table } from '@/components/ui/table'
import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { PredictionChart } from '@/components/charts/PredictionChart'
import { Pictograma, coresPorSexo } from '@/components/data/Pictograma'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COVERAGE_TOKEN, seriesToken } from '@/constants/chartColors'
import { ListaDeRecorte } from '@/features/vaccination/componentes/cobertura/ListaDeRecorte'
import type { CoverageOverviewComAviso } from '@/features/vaccination/hooks/useCoverageOverview'
import { formatInteger, formatPercent } from '@/utils/format'

import type { CoverageBreakdown } from '@/types/operations'

const ABAS = [
  { value: 'visao-geral', label: 'Visão Geral' },
  { value: 'idade', label: 'Por idade' },
  { value: 'sexo', label: 'Por sexo' },
  { value: 'territorio', label: 'Por território' },
  { value: 'historico', label: 'Histórico' },
] as const

const BARRA = [{ label: 'Cobertura', color: seriesToken(0), shape: 'bar' as const }]

/**
 * O detalhamento em cinco abas roláveis. Cada recorte é o gráfico de barras
 * deitadas (cabe em 390 px) seguido da lista com distância da meta e população.
 */
export function Detalhamento({
  dados,
  carregando,
}: {
  dados: CoverageOverviewComAviso | undefined
  carregando: boolean
}) {
  const base = {
    source: dados?.source ?? 'Fonte não informada',
    sourceUrl: dados?.sourceUrl,
    period: dados?.period ?? 'Sem período',
    loading: carregando,
  }

  const recorte = (
    titulo: string,
    descricao: string,
    linhas: CoverageBreakdown[],
    rotulo: string,
  ) => (
    <>
      <ChartFrame
        {...base}
        title={titulo}
        description={descricao}
        unit="% da população-alvo"
        legend={BARRA}
        ariaDescription={`Gráfico de barras: ${titulo.toLowerCase()}.`}
        isEmpty={!carregando && !linhas.length}
        height={Math.max(160, linhas.length * 44)}
      >
        <CategoryBarChart
          data={linhas.map((l) => ({ label: l.label, value: l.coverage }))}
          unit="percent"
          valueLabel="Cobertura"
          horizontal
        />
      </ChartFrame>
      {linhas.length ? <ListaDeRecorte linhas={linhas} rotulo={rotulo} /> : null}
    </>
  )

  const porSexo = (dados?.bySex ?? []).map((s) => ({ label: s.label, value: s.population }))
  const totalSexo = porSexo.reduce((s, x) => s + (x.value ?? 0), 0)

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

      <TabsContent value="visao-geral" className="mt-4">
        <ChartFrame
          {...base}
          title="Cobertura por dose"
          description="Quanto da população-alvo recebeu cada dose do esquema. A 2ª dose é contada por pessoa desde 2023; desde 2024 o calendário é de dose única, então a diferença entre as barras não é abandono."
          unit="% da população-alvo"
          legend={BARRA}
          ariaDescription="Gráfico de barras comparando a cobertura da primeira dose, da segunda dose e a cobertura geral."
          analysis={{
            kind: 'grafico',
            label: 'Cobertura por dose',
            snapshot: { primeira: dados?.firstDose, segunda: dados?.secondDose },
          }}
          height={180}
        >
          <CategoryBarChart
            data={[
              { label: '1ª dose', value: dados?.firstDose ?? null },
              { label: '2ª dose', value: dados?.secondDose ?? null },
              { label: 'Geral', value: dados?.coverage ?? null },
            ]}
            unit="percent"
            valueLabel="Cobertura"
            horizontal
          />
        </ChartFrame>
      </TabsContent>

      <TabsContent value="idade" className="mt-4 space-y-4">
        {recorte(
          'Cobertura por faixa etária',
          'Cobertura observada em cada faixa da população-alvo.',
          dados?.byAgeGroup ?? [],
          'Faixa etária',
        )}
      </TabsContent>

      <TabsContent value="sexo" className="mt-4 space-y-4">
        <ChartFrame
          {...base}
          title="Divisão da população-alvo"
          description="Como a população-alvo se reparte entre os sexos registrados."
          unit="pessoas"
          legend={[]}
          ariaDescription="Pictograma da divisão da população-alvo por sexo."
          isEmpty={!carregando && totalSexo === 0}
          height="auto"
          dataTable={
            <Table>
              <caption>População-alvo por sexo registrado</caption>
              <thead>
                <tr>
                  <th scope="col">Sexo</th>
                  <th scope="col">População-alvo</th>
                  <th scope="col">Participação</th>
                </tr>
              </thead>
              <tbody>
                {porSexo.map((s) => (
                  <tr key={s.label}>
                    <td>{s.label}</td>
                    <td>{formatInteger(s.value)}</td>
                    <td>
                      {s.value != null && totalSexo > 0
                        ? formatPercent((s.value / totalSexo) * 100)
                        : 'Sem dado'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          }
        >
          <Pictograma
            dados={porSexo}
            cores={coresPorSexo(porSexo)}
            unidade="pessoas na população-alvo"
          />
        </ChartFrame>
        {recorte(
          'Cobertura por sexo',
          'Cobertura observada segundo o sexo registrado na aplicação.',
          dados?.bySex ?? [],
          'Sexo',
        )}
      </TabsContent>

      <TabsContent value="territorio" className="mt-4 space-y-4">
        {recorte(
          'Cobertura por recorte territorial',
          'Agrupamentos de municípios ordenados pela cobertura observada.',
          dados?.byRegion ?? [],
          'Recorte',
        )}
      </TabsContent>

      <TabsContent value="historico" className="mt-4">
        <ChartFrame
          {...base}
          title="Série histórica"
          description="Cobertura ao longo dos anos. O trecho tracejado é estimativa do modelo, não dado observado."
          unit="% da população-alvo"
          legend={[
            { label: 'Observado', color: COVERAGE_TOKEN },
            { label: 'Previsto', color: COVERAGE_TOKEN, dashed: true },
          ]}
          ariaDescription="Gráfico de linha da cobertura vacinal por ano, com a estimativa do modelo em traço tracejado."
          isEmpty={!carregando && !dados?.history.length}
          height={300}
          dataTable={
            <Table>
              <caption>Cobertura vacinal por ano</caption>
              <thead>
                <tr>
                  <th scope="col">Ano</th>
                  <th scope="col">Cobertura</th>
                  <th scope="col">Origem</th>
                </tr>
              </thead>
              <tbody>
                {dados?.history.map((p) => (
                  <tr key={p.year}>
                    <td>{p.year}</td>
                    <td>{formatPercent(p.value)}</td>
                    <td>{p.predicted ? 'Previsto' : 'Observado'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          }
        >
          <PredictionChart points={dados?.history ?? []} target={dados?.target ?? null} />
        </ChartFrame>
      </TabsContent>
    </Tabs>
  )
}
