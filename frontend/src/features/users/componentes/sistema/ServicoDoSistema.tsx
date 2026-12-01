import { useState } from 'react'
import { Info, ChevronUp, Copy, Check } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import { formatDateTime } from '@/utils/format'

import type { SystemComponent } from '@/types/operations'

export const SITUACAO_DO_SERVICO: Record<
  SystemComponent['status'],
  { rotulo: string; ponto: string; texto: string; ordem: number }
> = {
  indisponivel: {
    rotulo: 'Indisponível',
    ponto: 'bg-status-critical',
    texto: 'text-tint-critical-fg',
    ordem: 0,
  },
  atencao: {
    rotulo: 'Atenção',
    ponto: 'bg-status-warning',
    texto: 'text-tint-warning-fg',
    ordem: 1,
  },
  operacional: {
    rotulo: 'Operacional',
    ponto: 'bg-status-good',
    texto: 'text-tint-good-fg',
    ordem: 2,
  },
}

export function ServicoDoSistema({ servico }: { servico: SystemComponent }) {
  const [detalhes, setDetalhes] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const s = SITUACAO_DO_SERVICO[servico.status] ?? SITUACAO_DO_SERVICO.indisponivel
  const ms = servico.latencyMs

  const copiarId = () => {
    void navigator.clipboard.writeText(servico.id)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <li className="border-b border-border/50 last:border-0">
      <div className="flex items-center justify-between p-4 sm:p-5">
        <div className="flex items-center gap-3 min-w-0">
          <span className={cn('size-2.5 shrink-0 rounded-full', s.ponto)} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-foreground font-semibold truncate">{servico.name}</h3>
            <p className={cn('text-xs font-semibold', s.texto)}>{s.rotulo}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="toque"
            onClick={() => setDetalhes(!detalhes)}
            className={cn('text-foreground-muted transition-colors', detalhes && 'bg-surface-alt text-foreground')}
            aria-label={detalhes ? 'Ocultar detalhes' : 'Ver detalhes e fontes'}
          >
            {detalhes ? <ChevronUp className="size-4" /> : <Info className="size-4" />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {detalhes && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden bg-surface-alt/50 border-t border-border/40"
          >
            <div className="p-4 sm:p-5 space-y-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">Diagnóstico técnico</span>
                <p className="text-small text-foreground-secondary mt-1 text-pretty">{servico.detail}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/40 text-xs">
                <dl className="flex items-center gap-2">
                  <dt className="text-foreground-muted">Identificador:</dt>
                  <dd className="text-foreground font-mono font-medium">{servico.id}</dd>
                </dl>
                <dl className="flex items-center gap-2">
                  <dt className="text-foreground-muted">Latência de resposta:</dt>
                  <dd className="text-foreground font-mono font-semibold">
                    {ms === null ? 'N/A' : `${ms} ms`}
                  </dd>
                </dl>
                <dl className="flex items-center gap-2 sm:col-span-2">
                  <dt className="text-foreground-muted">Última checagem do servidor:</dt>
                  <dd className="text-foreground font-medium">
                    {formatDateTime(servico.checkedAt)}
                  </dd>
                </dl>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-foreground-muted">
                <span>Fontes Oficiais: RNDS, SI-PNI, Base SQL/Parquet</span>
                <Button
                  variant="ghost"
                  size="toque"
                  onClick={copiarId}
                  className="text-xs h-7 px-2"
                >
                  {copiado ? <Check className="size-3.5 mr-1 text-status-good" /> : <Copy className="size-3.5 mr-1" />}
                  {copiado ? 'ID copiado' : 'Copiar ID'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}
