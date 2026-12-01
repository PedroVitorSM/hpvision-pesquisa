import { ArrowRight } from 'lucide-react'

import { SparkIcon } from '@/components/ai/SparkIcon'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { formatCompact, formatInteger, formatPercent } from '@/utils/format'

import type { DashboardSummary, VaccinationGapSummary } from '@/types/domain'

/**
 * Uma frase sobre o recorte, montada só com o que a API devolveu: sem meta, não
 * há "abaixo da meta"; sem lacuna, não há "faltam".
 */
export function fraseDaSintese(
  resumo: DashboardSummary | undefined,
  lacuna: VaccinationGapSummary | null | undefined,
) {
  if (resumo?.coverage == null)
    return 'Monitoramento da cobertura vacinal com predição de lacunas e apoio à decisão.'
  const meta = resumo.target
  const deficit = meta != null ? meta - resumo.coverage : null
  const posicao =
    meta == null
      ? ''
      : deficit != null && deficit > 0.05
        ? `, ${deficit.toFixed(1).replace('.', ',')} p.p. abaixo da meta de ${formatPercent(meta)}`
        : ', na meta'
  const faltam =
    lacuna?.faltam != null
      ? ` A estimativa é de ${formatInteger(lacuna.faltam)} adolescentes ainda por vacinar.`
      : ''
  return `A cobertura observada está em ${formatPercent(resumo.coverage)}${posicao}.${faltam}`
}

/** A leitura do recorte em uma frase e o atalho para o diagnóstico completo na Nira. */
export function SinteseDaIris({
  resumo,
  lacuna,
}: {
  resumo: DashboardSummary | undefined
  lacuna: VaccinationGapSummary | null | undefined
  onDiagnostico: () => void
}) {
  const analisados = resumo?.analysedMunicipalities ?? 0
  const parcela = (n: number | null | undefined) =>
    n != null && analisados > 0 ? formatPercent((n / analisados) * 100) : '—'
  const distancia =
    resumo?.coverage != null && resumo.target != null
      ? `${(resumo.target - resumo.coverage).toFixed(1).replace('.', ',')} p.p.`
      : '—'
  const intervalo =
    lacuna?.faltamMin != null && lacuna.faltamMax != null
      ? `${formatCompact(lacuna.faltamMin)} a ${formatCompact(lacuna.faltamMax)}`
      : '—'

  return (
    <section
      aria-labelledby="sintese-titulo"
      className="border-border/70 bg-surface-alt shadow-card flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5"
    >
      <h2
        id="sintese-titulo"
        className="text-foreground flex items-center gap-2 text-lg font-semibold"
      >
        <SparkIcon className="size-4" />
        Síntese da Nira
      </h2>
      <p className="text-foreground-secondary mt-3 text-sm leading-relaxed">
        {fraseDaSintese(resumo, lacuna)}
      </p>
      <p className="text-foreground-muted mt-3 text-xs leading-relaxed">
        Use esta leitura como ponto de partida. Confira as fontes e os limites do recorte antes de
        planejar uma ação.
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-2.5">
        {[
          ['Distância da meta', distancia],
          ['Parcela abaixo da referência', parcela(resumo?.belowReference)],
          ['Parcela em risco elevado', parcela(resumo?.highRisk)],
          ['Intervalo por vacinar', intervalo],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="bg-surface rounded-xl px-3 py-2.5">
            <dt className="text-foreground-muted text-xs">{rotulo}</dt>
            <dd className="text-foreground mt-0.5 text-base font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto pt-5">
        <Button asChild variant="outline" size="toque" className="w-full sm:w-fit">
          <Link to="/diagnostico">
            Abrir diagnóstico
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  )
}
