import { DetailSheet, DetailSheetItem } from '@/components/layout/DetailSheet'
import { SeloDaExecucao } from '@/features/models/componentes/experimentos/LinhaDoTempo'
import { NO_DATA, formatDateTime } from '@/utils/format'

import type { Experiment } from '@/types/operations'

/** O painel lateral de uma execução: dados, observações e cada métrica com unidade. */
export function PainelDaExecucao({
  execucao,
  onFechar,
}: {
  execucao: Experiment | null
  onFechar: () => void
}) {
  return (
    <DetailSheet
      open={execucao !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={execucao ? `${execucao.model} ${execucao.version}` : ''}
      description={execucao ? `Execução de ${formatDateTime(execucao.runAt)}` : undefined}
      badge={execucao ? <SeloDaExecucao status={execucao.status} /> : null}
    >
      {execucao ? (
        <div className="space-y-5">
          <dl>
            <DetailSheetItem label="Dataset">
              <span className="font-mono text-xs">{execucao.dataset}</span>
            </DetailSheetItem>
          </dl>
          <section>
            <h3 className="text-small text-foreground font-semibold">Observações</h3>
            <p className="text-small text-foreground-secondary mt-1 text-pretty">
              {execucao.notes || 'Sem observações registradas.'}
            </p>
          </section>
          <section>
            <h3 className="text-small text-foreground font-semibold">Métricas</h3>
            {execucao.metrics.length === 0 ? (
              <p className="text-small text-foreground-muted mt-1">
                Esta execução não produziu métricas.
              </p>
            ) : (
              <dl className="mt-2">
                {execucao.metrics.map((m) => (
                  <DetailSheetItem key={m.label} label={m.label}>
                    {m.value === null ? NO_DATA : `${m.value}${m.unit ? ` ${m.unit}` : ''}`}
                  </DetailSheetItem>
                ))}
              </dl>
            )}
          </section>
        </div>
      ) : null}
    </DetailSheet>
  )
}
