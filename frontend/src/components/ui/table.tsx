import { Slot } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'

import { cn } from '@/utils/cn'

/**
 * Primitivas de tabela — `table-eTm7gOta` do gabarito.
 *
 * Sete pedaços que só existem em conjunto: o contêiner é quem tem o scroll
 * horizontal (com a sombra de rolagem do `hpv-sombra-de-rolagem`), e a tabela
 * em si é sempre `w-full` — quem decide a largura é o contêiner, não cada
 * coluna. `translate-y-[2px]` no cabeçalho e na célula compensa o alinhamento
 * vertical do `th` em relação ao texto ao lado de um checkbox.
 *
 * Toda `Table` traz a barra com a contagem de linhas. Baixar e imprimir só existem em Relatórios.
 */
function Table({ className, ...props }: ComponentProps<'table'>) {
  const tabela = useRef<HTMLTableElement>(null)
  const [linhas, setLinhas] = useState(0)

  useEffect(() => {
    setLinhas(
      Array.from(tabela.current?.tBodies ?? []).reduce(
        (soma, corpo) => soma + corpo.rows.length,
        0,
      ),
    )
  })

  return (
    <div className="w-full">
      <div
        data-print-hidden
        className="border-border/70 flex items-center justify-between gap-3 border-b px-4 py-2.5"
      >
        <span className="text-foreground-muted text-xs">
          {linhas} {linhas === 1 ? 'linha' : 'linhas'}
        </span>
      </div>
      <div
        data-slot="table-container"
        className="hpv-sombra-de-rolagem relative w-full overflow-x-auto overscroll-x-contain"
      >
        <table
          ref={tabela}
          data-slot="table"
          className={cn(
            'w-full caption-bottom text-sm [&_td:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:first-child]:pl-6 [&_th:last-child]:pr-6',
            className,
          )}
          {...props}
        />
      </div>
    </div>
  )
}

function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={cn('[&_tr]:border-b', className)} {...props} />
}

function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  )
}

type TableRowProps = ComponentProps<'tr'> & {
  asChild?: boolean
}

function TableRow({ className, asChild = false, ...props }: TableRowProps) {
  // `asChild` deixa a linha ser um `motion.tr` com as classes da tabela.
  const Comp = asChild ? Slot.Slot : 'tr'
  return (
    <Comp
      data-slot="table-row"
      className={cn(
        'hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted border-b transition-colors',
        className,
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'text-foreground-secondary relative h-11 px-4 text-left align-middle text-xs font-semibold tracking-wide whitespace-nowrap uppercase',
        '[&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className,
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'relative px-4 py-3.5 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className,
      )}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell }
