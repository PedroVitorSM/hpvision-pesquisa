import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

/** Um grupo de ajustes: título com ícone, uma frase do que ele muda e as linhas. */
export function GrupoDeAjustes({
  titulo,
  descricao,
  Icone,
  className,
  children,
}: {
  titulo: string
  descricao?: ReactNode
  Icone?: LucideIcon
  className?: string
  children: ReactNode
}) {
  const id = `ajustes-${titulo.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'border-border/70 bg-surface shadow-card @container min-w-0 rounded-2xl border',
        className,
      )}
    >
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h2 id={id} className="text-foreground flex items-center gap-2 font-semibold">
          {Icone ? <Icone className="text-primary size-4" aria-hidden="true" /> : null}
          {titulo}
        </h2>
        {descricao ? (
          <p className="text-small text-foreground-secondary mt-1">{descricao}</p>
        ) : null}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

/** Uma linha de ajuste: rótulo e explicação à esquerda, o controle à direita (abaixo no celular estreito). */
export function LinhaDeAjuste({
  rotulo,
  nota,
  controle,
}: {
  rotulo: ReactNode
  nota?: ReactNode
  controle: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-6">
      <div className="min-w-0">
        <div className="text-foreground text-sm font-medium">{rotulo}</div>
        {nota ? <p className="text-small text-foreground-secondary mt-0.5">{nota}</p> : null}
      </div>
      <div className="min-w-0 @xl:w-56 @xl:shrink-0">{controle}</div>
    </div>
  )
}
