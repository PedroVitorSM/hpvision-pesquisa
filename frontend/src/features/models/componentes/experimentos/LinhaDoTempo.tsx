import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import { NO_DATA, formatDateTime } from '@/utils/format'

import type { Experiment } from '@/types/operations'

export const SITUACAO_DA_EXECUCAO: Record<
  Experiment['status'],
  { rotulo: string; classe: string; ponto: string; Icone: LucideIcon }
> = {
  concluido: {
    rotulo: 'Concluído',
    classe: 'bg-tint-good text-tint-good-fg',
    ponto: 'bg-status-good',
    Icone: CircleCheck,
  },
  'em-execucao': {
    rotulo: 'Em execução',
    classe: 'bg-tint-info text-tint-info-fg',
    ponto: 'bg-status-info',
    Icone: LoaderCircle,
  },
  falhou: {
    rotulo: 'Falhou',
    classe: 'bg-tint-critical text-tint-critical-fg',
    ponto: 'bg-status-critical',
    Icone: CircleX,
  },
}

export function SeloDaExecucao({ status }: { status: Experiment['status'] }) {
  const s = SITUACAO_DA_EXECUCAO[status]
  return (
    <span
      className={cn(
        'text-micro inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold',
        s.classe,
      )}
    >
      <s.Icone
        className={cn('size-3.5', status === 'em-execucao' && 'animate-spin')}
        aria-hidden="true"
      />
      {s.rotulo}
    </span>
  )
}

function resumoDasMetricas(metricas: Experiment['metrics']) {
  if (metricas.length === 0) return 'Sem métricas'
  if (metricas.every((m) => m.value === null)) return NO_DATA
  return `${metricas.length} métricas`
}

/** As execuções da mais recente para a mais antiga, numa linha do tempo vertical. */
export function LinhaDoTempo({
  execucoes,
  onAbrir,
}: {
  execucoes: Experiment[]
  onAbrir: (e: Experiment) => void
}) {
  const ordenadas = [...execucoes].sort((a, b) => b.runAt.localeCompare(a.runAt))
  return (
    <ol
      className="border-border relative ml-2 space-y-4 border-l pl-6"
      aria-label="Execuções do modelo"
    >
      {ordenadas.map((e) => (
        <li key={e.id} className="relative">
          <span
            className={cn(
              'ring-background absolute top-5 -left-[1.95rem] size-3 rounded-full ring-4',
              SITUACAO_DA_EXECUCAO[e.status].ponto,
            )}
            aria-hidden="true"
          />
          <article className="border-border/70 bg-surface shadow-card flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border p-4 sm:p-5">
            <div className="min-w-0 flex-1">
              <p className="text-micro text-foreground-muted tabular-nums">
                {formatDateTime(e.runAt)}
              </p>
              <h3 className="text-foreground mt-0.5 font-semibold">{e.model}</h3>
              <p className="text-small text-foreground-secondary mt-0.5">
                Versão <span className="font-mono">{e.version}</span>
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div>
                <dt className="text-micro text-foreground-muted">Dataset</dt>
                <dd className="text-foreground font-mono text-xs">{e.dataset}</dd>
              </div>
              <div>
                <dt className="text-micro text-foreground-muted">Resultados</dt>
                <dd className="text-foreground">{resumoDasMetricas(e.metrics)}</dd>
              </div>
            </dl>
            <div className="flex items-center gap-3">
              <SeloDaExecucao status={e.status} />
              <Button variant="outline" size="toque" onClick={() => onAbrir(e)}>
                Detalhes
              </Button>
            </div>
          </article>
        </li>
      ))}
    </ol>
  )
}
