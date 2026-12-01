import { useMemo, useState } from 'react'

import { CapsuleLineChart } from '@/components/charts/CapsuleLineChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { PredictionChart } from '@/components/charts/PredictionChart'
import { COVERAGE_TOKEN, seriesToken } from '@/constants/chartColors'
import { cn } from '@/utils/cn'

import type { DashboardSummary } from '@/types/domain'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const JANELAS_DE_MESES = [
  { id: '3m', rotulo: '3m', n: 3 },
  { id: '6m', rotulo: '6m', n: 6 },
  { id: '12m', rotulo: '12m', n: 12 },
] as const
const JANELAS_DE_ANOS = [
  { id: '5a', rotulo: '5a', n: 5 },
  { id: '10a', rotulo: '10a', n: 10 },
  { id: 'tudo', rotulo: 'Tudo', n: Infinity },
] as const

/** Escolha da janela: três botões de rádio com 44 px no celular. */
function Janela<T extends { id: string; rotulo: string }>({
  opcoes,
  valor,
  onChange,
  rotulo,
}: {
  opcoes: readonly T[]
  valor: T['id']
  onChange: (id: T['id']) => void
  rotulo: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className="bg-surface-sunken inline-flex rounded-lg p-0.5"
    >
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === valor}
          onClick={() => onChange(o.id)}
          className={cn(
            'focus-visible:ring-ring min-h-11 min-w-11 rounded-md px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none sm:min-h-8 sm:min-w-0',
            o.id === valor
              ? 'bg-surface text-foreground font-semibold shadow-xs'
              : 'text-foreground-muted hover:text-foreground',
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

/**
 * Como o recorte andou. Com doses por mês (um ano do microdado), barras de
 * doses; sem elas, a série anual de cobertura com o previsto tracejado e a meta.
 */
export function Evolucao({
  resumo,
  carregando,
  ano,
  periodo,
  fonte,
}: {
  resumo: DashboardSummary | undefined
  carregando: boolean
  ano: string
  periodo: string
  fonte: string
}) {
  const [meses, setMeses] = useState<(typeof JANELAS_DE_MESES)[number]['id']>('12m')
  const [anos, setAnos] = useState<(typeof JANELAS_DE_ANOS)[number]['id']>('tudo')
  const porMes = (resumo?.monthlyDoses?.length ?? 0) > 0

  const doses = useMemo(() => {
    const n = JANELAS_DE_MESES.find((j) => j.id === meses)?.n ?? 12
    return [...(resumo?.monthlyDoses ?? [])]
      .sort((a, b) => a.month - b.month)
      .slice(-n)
      .map((m) => ({ label: MESES[m.month - 1] ?? String(m.month), value: m.doses }))
  }, [resumo, meses])

  const serie = useMemo(() => {
    const n = JANELAS_DE_ANOS.find((j) => j.id === anos)?.n ?? Infinity
    return [...(resumo?.coverageSeries ?? [])].sort((a, b) => a.year - b.year).slice(-n)
  }, [resumo, anos])

  const vazio = porMes ? doses.length === 0 : !serie.some((p) => p.value !== null)
  const temPrevisao = serie.some((p) => p.predicted && p.value !== null)

  return (
    <ChartFrame
      title={porMes ? `Doses aplicadas em ${ano}` : 'Evolução da cobertura'}
      description={
        porMes
          ? 'Doses registradas por mês. Este total não representa a cobertura vacinal.'
          : temPrevisao
            ? 'Cobertura ao longo dos anos. A linha contínua mostra o observado; a tracejada, a estimativa.'
            : 'Cobertura observada ao longo dos anos disponíveis. Use a janela abaixo para explorar a série.'
      }
      unit={porMes ? 'doses' : '%'}
      source={fonte}
      sourceUrl={resumo?.sourceUrl}
      period={periodo}
      legend={
        porMes
          ? [{ label: 'Doses no mês', color: seriesToken(0), shape: 'bar' }]
          : [
              { label: 'Observado', color: COVERAGE_TOKEN },
              ...(temPrevisao ? [{ label: 'Previsto', color: COVERAGE_TOKEN, dashed: true }] : []),
            ]
      }
      ariaDescription={
        porMes
          ? `Doses aplicadas por mês em ${ano}.`
          : `Cobertura vacinal por ano, observada e prevista. Período ${periodo}.`
      }
      analysis={
        resumo
          ? {
              kind: 'grafico',
              id: 'evolucao-cobertura',
              label: 'Evolução da Cobertura Vacinal',
              snapshot: { serie: resumo.coverageSeries, meta: resumo.target },
            }
          : undefined
      }
      headerAction={
        porMes ? (
          <Janela
            opcoes={JANELAS_DE_MESES}
            valor={meses}
            onChange={setMeses}
            rotulo="Janela de meses"
          />
        ) : (
          <Janela
            opcoes={JANELAS_DE_ANOS}
            valor={anos}
            onChange={setAnos}
            rotulo="Janela de anos"
          />
        )
      }
      loading={carregando}
      isEmpty={!carregando && vazio}
      emptyTitle="Sem série para exibir"
      emptyDescription="Não há pontos disponíveis para os filtros selecionados."
      height={260}
    >
      {porMes ? (
        <CapsuleLineChart data={doses} valueLabel="Doses" />
      ) : (
        <PredictionChart points={serie} target={resumo?.target ?? null} />
      )}
    </ChartFrame>
  )
}
