import { DetailSheet, DetailSheetItem } from '@/components/layout/DetailSheet'
import { rotuloDaSituacao } from '@/features/cohorts/hooks/useCoortes'
import { formatDate, formatInteger, formatPercent } from '@/utils/format'

import type { Cohort } from '@/types/domain'

/** A ficha de uma coorte (folha de baixo no celular, painel lateral no computador). A fonte é a que a API declarou. */
export function FichaDaCoorte({
  coorte,
  atualizadoEm,
  fonte,
  onFechar,
}: {
  coorte: Cohort | null
  atualizadoEm: string | null
  fonte: string | null
  onFechar: () => void
}) {
  /* Pessoas estimadas a partir da população-alvo e da cobertura da 1ª dose; sem isso (ou com a imputação instável), não há número. */
  const pessoas =
    coorte &&
    !coorte.imputacaoInstavel &&
    coorte.targetPopulation != null &&
    coorte.firstDose != null
      ? (() => {
          const parte = Math.max(0, Math.min(100, coorte.firstDose))
          const vacinados = Math.round((coorte.targetPopulation * parte) / 100)
          return { parte, vacinados, faltam: coorte.targetPopulation - vacinados }
        })()
      : null

  return (
    <DetailSheet
      open={coorte !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={coorte ? `Coorte de ${coorte.birthYear}` : ''}
      description={coorte?.ageLabel}
    >
      {coorte ? (
        <>
          {pessoas ? (
            <div className="mb-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-surface-alt rounded-xl px-3 py-2.5">
                  <p className="text-foreground-muted text-xs">Vacinados na 1ª dose (estim.)</p>
                  <p className="text-foreground mt-0.5 text-lg font-semibold tabular-nums">
                    {formatInteger(pessoas.vacinados)}
                  </p>
                </div>
                <div className="bg-surface-alt rounded-xl px-3 py-2.5">
                  <p className="text-foreground-muted text-xs">Ainda por vacinar (estim.)</p>
                  <p className="text-foreground mt-0.5 text-lg font-semibold tabular-nums">
                    {formatInteger(pessoas.faltam)}
                  </p>
                </div>
              </div>
              <div
                role="progressbar"
                aria-label="Cobertura da 1ª dose"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pessoas.parte)}
                className="bg-surface-sunken h-2 overflow-hidden rounded-full"
              >
                <div
                  className="from-destaque-claro to-destaque h-full rounded-full bg-gradient-to-r"
                  style={{ width: `${pessoas.parte}%` }}
                />
              </div>
            </div>
          ) : null}
          <dl>
            <DetailSheetItem label="População-alvo">
              {formatInteger(coorte.targetPopulation)}
            </DetailSheetItem>
            <DetailSheetItem label="1ª dose">
              {coorte.imputacaoInstavel ? (
                <span className="text-status-warning">acima de 100% · imputação instável</span>
              ) : (
                formatPercent(coorte.firstDose, 'Sem dado')
              )}
            </DetailSheetItem>
            {coorte.completeSchedule !== undefined ? (
              <>
                <DetailSheetItem label="2ª dose">
                  {formatPercent(coorte.secondDose, 'Sem dado')}
                </DetailSheetItem>
                <DetailSheetItem label="Esquema completo">
                  {formatPercent(coorte.completeSchedule, 'Sem dado')}
                </DetailSheetItem>
                <DetailSheetItem label="Só a 1ª dose">
                  {formatPercent(coorte.onlyFirstDose ?? null, 'Sem dado')}
                </DetailSheetItem>
                <DetailSheetItem label="Pessoas com dose desde 2023">
                  {formatInteger(coorte.startedCount ?? null)}
                </DetailSheetItem>
              </>
            ) : (
              <DetailSheetItem label="Esquema completo">
                {formatPercent(coorte.secondDose, 'não extraída da fonte')}
              </DetailSheetItem>
            )}
            <DetailSheetItem label="Situação">{rotuloDaSituacao(coorte.status)}</DetailSheetItem>
            <DetailSheetItem label="Posição em">{formatDate(atualizadoEm)}</DetailSheetItem>
            <DetailSheetItem label="Recorte">9 a 14 anos</DetailSheetItem>
          </dl>
          <p className="text-foreground-muted mt-4 text-xs leading-relaxed">
            <span className="text-foreground-secondary font-medium">Fonte: </span>
            {fonte ?? 'Fonte não informada'}
          </p>
        </>
      ) : null}
    </DetailSheet>
  )
}
