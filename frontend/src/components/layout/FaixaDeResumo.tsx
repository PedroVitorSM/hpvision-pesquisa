import type { LucideIcon } from 'lucide-react'

import { cn } from '@/utils/cn'

export interface ItemDoResumo {
  rotulo: string
  valor: string
  nota?: string
  icone: LucideIcon
  /** Tom do chip do ícone; `info` por padrão. */
  tom?: 'info' | 'good' | 'warning' | 'critical'
}

const TONS = {
  info: 'bg-tint-info text-tint-info-fg',
  good: 'bg-tint-good text-tint-good-fg',
  warning: 'bg-tint-warning text-tint-warning-fg',
  critical: 'bg-tint-critical text-tint-critical-fg',
} as const

/**
 * Faixa de números no topo de uma tela: um cartão por item, com o ícone num chip
 * tingido, o valor em destaque e uma nota. Dá à tela o mesmo começo da Visão
 * Geral, em vez de abrir direto na lista.
 */
export function FaixaDeResumo({ itens }: { itens: ItemDoResumo[] }) {
  return (
    <section
      aria-label="Resumo"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]"
    >
      {itens.map(({ rotulo, valor, nota, icone: Icone, tom = 'info' }) => (
        <article
          key={rotulo}
          className="border-border/70 bg-surface shadow-card flex min-w-0 items-start gap-3.5 rounded-2xl border p-4 sm:p-5"
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl',
              TONS[tom],
            )}
          >
            <Icone className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-foreground-secondary text-sm">{rotulo}</p>
            <p className="text-foreground mt-1 text-2xl leading-tight font-bold tabular-nums">
              {valor}
            </p>
            {nota ? <p className="text-foreground-muted mt-1 text-xs">{nota}</p> : null}
          </div>
        </article>
      ))}
    </section>
  )
}
