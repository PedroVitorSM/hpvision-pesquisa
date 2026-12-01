import type { ReactNode } from 'react'

import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { AjudaDaFonte } from '@/components/layout/BotaoDaFonte'
import { PredictionBadge } from '@/components/data/PredictionBadge'
import { RISK_META } from '@/constants/risk'
import { GLOSSARY } from '@/constants/scientificGlossary'
import { formatDate, formatInteger, formatPercent } from '@/utils/format'

import type { MunicipalityDetail } from '@/types/domain'

function Numero({
  rotulo,
  ajuda,
  extra,
  children,
  nota,
}: {
  rotulo: string
  ajuda?: string
  extra?: ReactNode
  children: ReactNode
  nota?: string
}) {
  return (
    <div className="bg-surface border-border rounded-2xl border p-3.5 sm:p-4">
      <dt className="text-foreground-secondary flex flex-wrap items-center gap-1 text-xs font-medium">
        {rotulo}
        {ajuda ? <AjudaDaFonte content={ajuda} label={rotulo} /> : null}
        {extra}
      </dt>
      <dd className="text-foreground mt-1.5 text-2xl font-bold tabular-nums">{children}</dd>
      {nota ? <p className="text-foreground-muted mt-1 text-xs leading-snug">{nota}</p> : null}
    </div>
  )
}

/**
 * O território em uma linha (região, código IBGE, anos de série) e os seis
 * números da ficha em grade de 2 colunas no celular, 3 no tablet e 6 no computador.
 */
export function NumerosDaFicha({ municipio }: { municipio: MunicipalityDetail }) {
  return (
    <section aria-label="Indicadores do município" className="space-y-3">
      <p className="text-foreground-secondary flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="text-primary font-semibold uppercase">{municipio.region}</span>
        <span aria-hidden="true">·</span>
        <span>Código IBGE {municipio.id}</span>
        <span aria-hidden="true">·</span>
        <span>série de {municipio.coverageHistory.length} anos</span>
      </p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
        <Numero rotulo="Cobertura" ajuda={GLOSSARY.coberturaAtual}>
          {formatPercent(municipio.coverage, 'Sem dado')}
        </Numero>
        <Numero rotulo="Predição" ajuda={GLOSSARY.coberturaPrevista} extra={<PredictionBadge />}>
          {formatPercent(municipio.prediction, 'Sem dado')}
        </Numero>
        <Numero rotulo="População-alvo" ajuda={GLOSSARY.populacaoAlvo}>
          {formatInteger(municipio.targetPopulation, 'Sem dado')}
        </Numero>
        <Numero rotulo="Tendência" ajuda={GLOSSARY.tendencia}>
          <span className="text-base font-semibold">
            <TrendIndicator trend={municipio.trend} />
          </span>
        </Numero>
        <Numero
          rotulo="Risco"
          ajuda={GLOSSARY.risco}
          nota={municipio.risk ? RISK_META[municipio.risk].description : undefined}
        >
          <RiskBadge level={municipio.risk} />
        </Numero>
        <Numero rotulo="Última atualização">
          <span className="text-base font-semibold">{formatDate(municipio.updatedAt)}</span>
        </Numero>
      </dl>
    </section>
  )
}
