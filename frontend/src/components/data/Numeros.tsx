import type { ReactNode } from 'react'

import { AjudaDaFonte } from '@/components/layout/BotaoDaFonte'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'

export interface Numero {
  rotulo: string
  /** `null` mostra "Sem dado"; nunca vira zero. */
  valor: ReactNode | null
  ajuda?: string
  nota?: ReactNode
}

/**
 * A faixa de números de uma página, mobile first: 2 colunas no celular, 4 a
 * partir de `lg`. Rótulo com ajuda, valor grande, nota pequena; esqueleto
 * enquanto carrega e "Sem dado" quando a API não mediu.
 */
export function Numeros({
  itens,
  carregando = false,
  className,
}: {
  itens: Numero[]
  carregando?: boolean
  className?: string
}) {
  return (
    <dl className={cn('grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4', className)}>
      {itens.map((n) => (
        <div
          key={n.rotulo}
          className="border-border/70 bg-surface shadow-card flex min-w-0 flex-col rounded-2xl border p-3.5 sm:p-4"
        >
          <dt className="text-foreground-secondary flex flex-wrap items-center gap-1 text-xs font-medium sm:text-sm">
            {n.rotulo}
            {n.ajuda ? <AjudaDaFonte content={n.ajuda} label={n.rotulo} /> : null}
          </dt>
          <dd className="text-foreground mt-auto pt-2 text-2xl leading-none font-bold tabular-nums sm:text-3xl">
            {carregando ? (
              <Skeleton className="h-8 w-20" />
            ) : n.valor === null ? (
              <span className="text-foreground-muted text-base font-medium">Sem dado</span>
            ) : (
              n.valor
            )}
          </dd>
          {n.nota && !carregando ? (
            <dd className="text-foreground-muted mt-1.5 text-xs leading-snug">{n.nota}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  )
}
