import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useMediaQuery } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'
import { veioDeControleInterno } from '@/utils/linhaClicavel'
import type { ReactNode } from 'react'

/**
 * Tabela que vira cartão no estreito — `ResponsiveTable-IGanzQeW` do gabarito.
 *
 * O que faz deste componente e não de cada tela a decisão certa: **qual coluna
 * vira o título do cartão, qual vira o subtítulo e quais vão para a lista de
 * pares**. Está declarado nos dados da coluna (`role: 'titulo' | 'secundario'`),
 * e por isso a mesma tabela se apresenta de duas formas sem ninguém reescrever
 * a regra por tela — colunas marcadas `hideOnCard` simplesmente não existem no
 * cartão, que é como se desmancha uma tabela de sete colunas numa tela de 360px.
 *
 * A quebra é em `xl` (1280px), não em `md`: abaixo disso o número de colunas
 * que sobrevive lido de pé já é pequeno demais para justificar a tabela.
 *
 * A linha clicável é acessível de verdade — `role="button"`, `tabIndex` e
 * `Enter`/`Espaço`, com `veioDeControleInterno` garantindo que clicar num link
 * DENTRO da linha não abra a linha.
 */
export interface Coluna<T> {
  id: string
  header: ReactNode
  /** Papel da coluna no cartão do celular. */
  role?: 'titulo' | 'secundario'
  numeric?: boolean
  /** Some do cartão (mas não da tabela). */
  hideOnCard?: boolean
  compacta?: boolean
  expande?: boolean
  headerClassName?: string
  className?: string
  cell: (linha: T) => ReactNode
}

interface ResponsiveTableProps<T> {
  rows: T[]
  columns: Coluna<T>[]
  rowKey: (linha: T) => string | number
  caption?: string
  cardActions?: (linha: T) => ReactNode
  onRowClick?: (linha: T) => void
  className?: string
}

export function ResponsiveTable<T>({
  rows,
  columns,
  rowKey,
  caption,
  cardActions,
  onRowClick,
  className,
}: ResponsiveTableProps<T>) {
  const mesa = useMediaQuery('(min-width: 1280px)')

  const titulo = columns.find((c) => c.role === 'titulo') ?? columns[0]
  const secundario = columns.find((c) => c.role === 'secundario')
  const restantes = columns.filter((c) => c !== titulo && c !== secundario && !c.hideOnCard)

  const teclado = (linha: T, evento: React.KeyboardEvent) => {
    if (veioDeControleInterno(evento)) return
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault()
      onRowClick?.(linha)
    }
  }
  const clique = (linha: T, evento: React.MouseEvent) => {
    if (veioDeControleInterno(evento)) return
    onRowClick?.(linha)
  }

  if (mesa) {
    return (
      <Card className={cn('gap-0 overflow-hidden p-0', className)}>
        <Table className="hpv-tabela-compacta">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <TableHeader>
            <TableRow>
              {columns.map((coluna) => (
                <TableHead
                  key={coluna.id}
                  className={cn(coluna.numeric && 'text-right', coluna.headerClassName)}
                  data-numeric={coluna.numeric || undefined}
                  data-encolhe={coluna.compacta || undefined}
                  data-expande={coluna.expande || undefined}
                >
                  {coluna.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((linha) => (
              <TableRow
                key={rowKey(linha)}
                role={onRowClick ? 'button' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? (e) => clique(linha, e) : undefined}
                onKeyDown={onRowClick ? (e) => teclado(linha, e) : undefined}
                className={cn(onRowClick && 'hover:bg-surface-alt cursor-pointer')}
              >
                {columns.map((coluna) => (
                  <TableCell
                    key={coluna.id}
                    className={cn(
                      coluna.numeric && 'text-right whitespace-nowrap tabular-nums',
                      coluna.className,
                    )}
                    data-encolhe={coluna.compacta || undefined}
                    data-expande={coluna.expande || undefined}
                  >
                    {coluna.cell(linha)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    )
  }

  return (
    <ul className={cn('grid gap-3', className)}>
      {rows.map((linha) => (
        <li key={rowKey(linha)}>
          <Card
            className={cn(
              'gap-0 p-4',
              onRowClick &&
                'hover:border-primary/60 focus-visible:ring-ring cursor-pointer transition-colors focus-visible:ring-2 focus-visible:outline-none',
            )}
            role={onRowClick ? 'button' : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            onClick={onRowClick ? (e) => clique(linha, e) : undefined}
            onKeyDown={onRowClick ? (e) => teclado(linha, e) : undefined}
          >
            <div className="text-body-sm text-foreground font-semibold">{titulo?.cell(linha)}</div>
            {secundario ? (
              <div className="text-small text-foreground-secondary mt-0.5">
                {secundario.cell(linha)}
              </div>
            ) : null}
            <dl className="mt-3">
              {restantes.map((coluna) => (
                <div
                  key={coluna.id}
                  className="border-border grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-baseline gap-3 border-t py-2.5"
                >
                  <dt className="text-small text-foreground-secondary min-w-0 break-words">
                    {coluna.header}
                  </dt>
                  <dd
                    className={cn(
                      'text-body-sm text-foreground min-w-0 text-right break-words',
                      coluna.numeric && 'font-medium tabular-nums',
                    )}
                  >
                    {coluna.cell(linha)}
                  </dd>
                </div>
              ))}
            </dl>
            {cardActions ? (
              <div className="border-border mt-3 flex flex-wrap justify-end gap-2 border-t pt-3">
                {cardActions(linha)}
              </div>
            ) : null}
          </Card>
        </li>
      ))}
    </ul>
  )
}
