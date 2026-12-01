import { TriangleAlert } from 'lucide-react'

import { DetailSheet, DetailSheetItem } from '@/components/layout/DetailSheet'
import { cn } from '@/utils/cn'
import { formatInteger } from '@/utils/format'

import type { HealthUnit } from '@/types/domain'

export const TIPOS: Record<HealthUnit['kind'], string> = {
  ubs: 'Unidade básica',
  posto: 'Posto de saúde',
  clinica: 'Clínica ou especialidade',
  hospital: 'Hospital',
  imunizacao: 'Centro de imunização',
  movel: 'Unidade móvel',
  apoio: 'Apoio e diagnose',
  outro: 'Outro',
}

export const SITUACOES: Record<HealthUnit['status'], { rotulo: string; classe: string }> = {
  ativa: { rotulo: 'Ativa', classe: 'bg-tint-good text-tint-good-fg' },
  'sem-registro': { rotulo: 'Sem registro', classe: 'bg-tint-warning text-tint-warning-fg' },
  inativa: { rotulo: 'Inativa', classe: 'bg-surface-alt text-foreground-secondary' },
}

export const ultimoAno = (u: HealthUnit) =>
  u.lastYear === null ? 'Sem registro' : String(u.lastYear)

/** O selo da situação; fora de "Ativa" ganha o triângulo, para não depender só da cor. */
export function SeloDaSituacao({ status }: { status: HealthUnit['status'] }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        SITUACOES[status].classe,
      )}
    >
      {status === 'ativa' ? null : <TriangleAlert className="size-3" aria-hidden="true" />}
      {SITUACOES[status].rotulo}
    </span>
  )
}

/** A ficha de uma unidade; sem registro, lembra que falta de dado não é falta de vacinação. */
export function FichaDaUnidade({
  unidade,
  onFechar,
}: {
  unidade: HealthUnit | null
  onFechar: () => void
}) {
  return (
    <DetailSheet
      open={unidade !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={unidade?.name ?? ''}
      description={unidade?.municipalityLabel}
      badge={unidade ? <SeloDaSituacao status={unidade.status} /> : null}
    >
      {unidade ? (
        <>
          <dl className="mt-1">
            <DetailSheetItem label="Tipo">{TIPOS[unidade.kind]}</DetailSheetItem>
            <DetailSheetItem label="Município">{unidade.municipalityLabel}</DetailSheetItem>
            <DetailSheetItem label="Doses no período">
              {formatInteger(unidade.dosesInPeriod)}
            </DetailSheetItem>
            <DetailSheetItem label="Último registro">{ultimoAno(unidade)}</DetailSheetItem>
            <DetailSheetItem label="Situação">{SITUACOES[unidade.status].rotulo}</DetailSheetItem>
          </dl>
          {unidade.status === 'sem-registro' ? (
            <p className="bg-tint-warning text-tint-warning-fg mt-4 rounded-lg p-3 text-sm text-pretty">
              Sem envio no período esperado. Ausência de registro não é ausência de vacinação —
              antes de ler isso como queda de cobertura, confirme se a unidade está transmitindo.
            </p>
          ) : null}
        </>
      ) : null}
    </DetailSheet>
  )
}
