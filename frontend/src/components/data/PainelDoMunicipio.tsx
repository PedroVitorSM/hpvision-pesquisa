import { Cobertura } from '@/components/data/Cobertura'
import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { BotaoDaFonte } from '@/components/layout/BotaoDaFonte'
import { DetailSheet, DetailSheetItem } from '@/components/layout/DetailSheet'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { formatDate, formatInteger, formatPercent } from '@/utils/format'

import type { MunicipalitySummary } from '@/types/domain'

const META = 90
const TABNET = 'http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def'

interface PainelDoMunicipioProps {
  /** `null` fecha o painel. */
  municipio: MunicipalitySummary | null
  onOpenChange: (aberto: boolean) => void
}

/**
 * Resumo de um município ao clicar na linha — `m` de `PainelDoMunicipio-B2MLb8hW.js`.
 *
 * Usado no Dashboard e na lista de Municípios. A ficha completa fica a um
 * botão de distância; aqui vai só o que cabe numa olhada, com o recorte dito.
 */
export function PainelDoMunicipio({ municipio, onOpenChange }: PainelDoMunicipioProps) {
  const cobertura = municipio?.coverage ?? null
  const alvo = municipio?.targetPopulation ?? null
  /* Pessoas por vacinar: o que falta da população-alvo para chegar a 100% da cobertura observada. */
  const porVacinar =
    cobertura !== null && alvo !== null
      ? Math.max(0, Math.round((alvo * (100 - Math.min(100, cobertura))) / 100))
      : null
  const distancia = cobertura !== null ? Math.max(0, META - cobertura) : null

  return (
    <DetailSheet
      open={municipio !== null}
      onOpenChange={onOpenChange}
      title={municipio?.name ?? ''}
      description={municipio ? `${municipio.ufName} · ${municipio.region}` : undefined}
      badge={municipio?.risk ? <RiskBadge level={municipio.risk} size="sm" /> : undefined}
      actions={
        municipio ? (
          <>
            <BotaoDaFonte
              source="TabNet/PNI (DATASUS) · denominador IBGE · 1ª dose, 9 a 14 anos"
              sourceUrl={TABNET}
            />
            <Button asChild size="sm">
              <Link to={`/municipios/${municipio.id}`}>Município</Link>
            </Button>
          </>
        ) : undefined
      }
    >
      <dl>
        <DetailSheetItem label="Cobertura observada">
          <Cobertura value={municipio?.coverage ?? null} />
        </DetailSheetItem>
        <DetailSheetItem label="Cobertura prevista">
          {formatPercent(municipio?.prediction ?? null)}
        </DetailSheetItem>
        <DetailSheetItem label="Tendência">
          <TrendIndicator trend={municipio?.trend ?? null} />
        </DetailSheetItem>
        <DetailSheetItem label="População-alvo">
          {formatInteger(municipio?.targetPopulation ?? null)}
        </DetailSheetItem>
        <DetailSheetItem label="Por vacinar (estimado)">
          {porVacinar === null ? 'Sem dado' : formatInteger(porVacinar)}
        </DetailSheetItem>
        <DetailSheetItem label="Distância da meta (90%)">
          {distancia === null ? 'Sem dado' : `${distancia.toFixed(1).replace('.', ',')} p.p.`}
        </DetailSheetItem>
        <DetailSheetItem label="Código IBGE">{municipio?.id ?? '—'}</DetailSheetItem>
        <DetailSheetItem label="Atualização">
          {formatDate(municipio?.updatedAt ?? null)}
        </DetailSheetItem>
        <DetailSheetItem label="Recorte">
          1ª dose, 9 a 14 anos · TabNet/PNI com denominador IBGE
        </DetailSheetItem>
      </dl>
    </DetailSheet>
  )
}
