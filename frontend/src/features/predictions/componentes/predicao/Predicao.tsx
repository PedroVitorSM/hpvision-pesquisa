import { Table } from '@/components/ui/table'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { PredictionChart } from '@/components/charts/PredictionChart'
import { COVERAGE_TOKEN } from '@/constants/chartColors'
import { cn } from '@/utils/cn'
import { formatDate, formatPercent } from '@/utils/format'

import type { PredictionResult } from '@/types/domain'

export const HORIZONTES = [
  { anos: 1, rotulo: '1 ano' },
  { anos: 3, rotulo: '3 anos' },
  { anos: 5, rotulo: '5 anos' },
] as const

/** O horizonte em três botões de rádio de 44 px: a escolha fica à vista, sem abrir menu. */
export function EscolhaDoHorizonte({
  valor,
  onChange,
}: {
  valor: number
  onChange: (anos: number) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Horizonte"
      className="bg-surface-sunken grid grid-cols-3 gap-1 rounded-lg p-1 sm:inline-grid"
    >
      {HORIZONTES.map((h) => (
        <button
          key={h.anos}
          type="button"
          role="radio"
          aria-checked={valor === h.anos}
          onClick={() => onChange(h.anos)}
          className={cn(
            'focus-visible:ring-ring min-h-11 rounded-md px-4 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none sm:min-h-9',
            valor === h.anos
              ? 'bg-primary text-primary-foreground'
              : 'text-foreground-secondary hover:text-foreground',
          )}
        >
          {h.rotulo}
        </button>
      ))}
    </div>
  )
}

const numero = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

/** A confiança vem das métricas do próprio ajuste: largura do intervalo de 95%, R² e erro padrão. */
function textoDeConfianca(modelo: PredictionResult['model'] | undefined): string {
  const metrica = (nome: RegExp) => modelo?.metrics.find((m) => nome.test(m.label))?.value ?? null
  const largura = metrica(/intervalo/i)
  if (largura === null) return 'Confiança: sem medida para este recorte.'
  const r2 = metrica(/^R²$/)
  const erro = metrica(/erro padr/i)
  return (
    `Confiança: intervalo de 95% com largura de ${numero(largura)} pp` +
    (r2 !== null ? `; R² de ${numero(r2)}` : '') +
    (erro !== null ? `; erro padrão de ${numero(erro)} pp` : '') +
    '.'
  )
}

/** Nome, versão, data e período de treino do modelo que gerou a estimativa, com a confiança medida no ajuste. */
export function ModeloDaEstimativa({ modelo }: { modelo: PredictionResult['model'] | undefined }) {
  const linhas: [string, string][] = [
    ['Nome', modelo?.name ?? 'Não informado'],
    ['Versão', modelo?.version ?? 'Não informada'],
    ['Atualizado em', formatDate(modelo?.updatedAt)],
    ['Período utilizado', modelo?.trainingPeriod ?? 'Não informado'],
  ]
  return (
    <section
      aria-labelledby="modelo-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
    >
      <h2
        id="modelo-titulo"
        className="text-foreground-muted text-xs font-semibold tracking-wide uppercase"
      >
        Modelo
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm lg:grid-cols-1">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="min-w-0 lg:flex lg:justify-between lg:gap-3">
            <dt className="text-foreground-secondary text-xs lg:text-sm">{rotulo}</dt>
            <dd className="text-foreground font-medium break-words tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
      <p className="border-border text-foreground-muted mt-3 border-t pt-3 text-xs">
        {textoDeConfianca(modelo)}
      </p>
    </section>
  )
}

/** A série observada e a projetada no mesmo gráfico, com a tabela acessível. */
export function SerieDaEstimativa({
  data,
  carregando,
}: {
  data: PredictionResult | undefined
  carregando: boolean
}) {
  const serie = data?.series ?? []
  return (
    <ChartFrame
      title="Histórico e previsão"
      description="Onde a série observada termina e a estimativa começa. O traço tracejado é o que o modelo projeta."
      unit="% da população-alvo"
      source={data?.source ?? 'Registros de imunização'}
      sourceUrl={data?.sourceUrl}
      period={`${serie[0]?.year ?? 'sem ano'} – ${serie.at(-1)?.year ?? 'sem ano'}`}
      legend={[
        { label: 'Observado', color: COVERAGE_TOKEN },
        { label: 'Previsto', color: COVERAGE_TOKEN, dashed: true },
      ]}
      ariaDescription="Gráfico de linha com a série observada em traço contínuo e a previsão em traço tracejado."
      loading={carregando}
      isEmpty={!carregando && serie.length === 0}
      height={300}
      analysis={{ kind: 'grafico', label: 'Histórico e previsão', snapshot: { serie } }}
      dataTable={
        <Table>
          <caption>Cobertura por ano</caption>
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
      }
    >
      <PredictionChart points={serie} />
    </ChartFrame>
  )
}
