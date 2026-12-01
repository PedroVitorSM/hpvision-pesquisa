import { Globe } from 'lucide-react'

import { TOM_DO_RESULTADO } from '@/features/audit/componentes/trilha/ResumoDaTrilha'
import { porDia } from '@/features/audit/hooks/useTrilha'
import { cn } from '@/utils/cn'

import type { AuditEntry } from '@/types/operations'

const DIA = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

const CODIGO =
  'bg-surface-alt text-foreground-secondary rounded px-1.5 py-0.5 font-mono text-xs break-all'

/**
 * A trilha agrupada por dia. No celular cada registro é um bloco empilhado;
 * a partir de `lg` vira uma linha de cinco colunas alinhadas.
 */
export function LinhaDoTempoDaTrilha({ linhas }: { linhas: AuditEntry[] }) {
  return (
    <div className="space-y-6">
      {porDia(linhas).map(({ dia, registros }) => (
        <section
          key={dia}
          aria-labelledby={`dia-${dia}`}
          className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
        >
          <h2
            id={`dia-${dia}`}
            className="border-border bg-surface-alt text-foreground-secondary flex items-center justify-between border-b px-4 py-2.5 text-xs font-semibold first-letter:uppercase sm:px-5"
          >
            <span>{DIA.format(new Date(`${dia}T12:00:00`))}</span>
            <span className="text-foreground-muted font-normal tabular-nums">
              {registros.length} {registros.length === 1 ? 'registro' : 'registros'}
            </span>
          </h2>
          <ol className="divide-border divide-y">
            {registros.map((r) => (
              <li
                key={r.id}
                className="grid gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5 lg:grid-cols-[4rem_minmax(0,1.3fr)_minmax(0,1.6fr)_7rem_8rem] lg:items-center"
              >
                <time
                  dateTime={r.at}
                  className="text-foreground-muted order-first font-mono text-xs tabular-nums lg:order-none"
                >
                  {HORA.format(new Date(r.at))}
                </time>
                <div className="min-w-0">
                  <p className="text-foreground truncate text-sm font-semibold">{r.userName}</p>
                  <p className="text-foreground-muted truncate font-mono text-xs">{r.userEmail}</p>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-foreground font-medium">{r.action}</span>
                  <span className="text-foreground-muted" aria-hidden="true">
                    em
                  </span>
                  <code className={CODIGO}>{r.resource}</code>
                </div>
                <span
                  className={cn(
                    'w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    (TOM_DO_RESULTADO[r.result] ?? TOM_DO_RESULTADO.erro).selo,
                  )}
                >
                  {r.result}
                </span>
                <span className="text-foreground-muted inline-flex items-center gap-1 font-mono text-xs lg:justify-end">
                  <Globe className="size-3 shrink-0" aria-hidden="true" />
                  <span className="sr-only">Origem:</span>
                  {r.ip || 'Origem não registrada'}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
