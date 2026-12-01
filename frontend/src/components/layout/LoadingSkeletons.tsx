import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'

/**
 * Esqueleto de carregamento — `LoadingSkeletons-DU9-SAou` do gabarito.
 *
 * A escolha aqui é reapresentar o ARRANJO da tela, não um spinner genérico: a
 * pessoa que esperava quatro cartões vê quatro cartões piscando, e a que
 * esperava uma tabela vê o número de linhas dela. Quando o dado chega, nada
 * pula de lugar — o esqueleto ocupa exatamente o espaço do conteúdo.
 *
 * `role="status"` + `aria-busy` faz o leitor de tela anunciar a espera uma vez,
 * em vez de ler cada bloco vazio em voz alta.
 */

function KpiSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-4', className)} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="gap-0 p-5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-4 h-9 w-24" />
          <Skeleton className="mt-3 h-3 w-32" />
        </Card>
      ))}
    </div>
  )
}

function ChartSkeleton({ height = 260, className }: { height?: number; className?: string }) {
  return (
    <Card className={cn('gap-0 p-5', className)} aria-hidden="true">
      <Skeleton className="h-5 w-56" />
      <Skeleton className="mt-2 h-3 w-full max-w-lg" />
      <div className="mt-4 flex gap-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="mt-4 w-full rounded-xl" style={{ height }} />
    </Card>
  )
}

function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <>
      {/* No celular a tabela vira cartão, então o esqueleto também. */}
      <div className="grid gap-3 xl:hidden" aria-hidden="true">
        {Array.from({ length: Math.min(rows, 4) }, (_, row) => (
          <Card key={row} className="gap-0 p-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-24" />
            <div className="mt-3 space-y-2">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex justify-between gap-4">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3 w-14" />
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <Card className="hidden gap-0 overflow-hidden p-0 xl:block" aria-hidden="true">
        <div className="border-border flex gap-4 border-b px-4 py-3">
          {Array.from({ length: columns }, (_, i) => (
            <Skeleton key={i} className="h-3 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="border-border flex gap-4 border-b px-4 py-4 last:border-b-0">
            {Array.from({ length: columns }, (_, col) => (
              <Skeleton key={col} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </Card>
    </>
  )
}

interface LoadingSkeletonsProps {
  kpis?: number
  chart?: boolean
  chartHeight?: number
  table?: boolean
  tableRows?: number
  tableColumns?: number
}

export function LoadingSkeletons({
  kpis = 4,
  chart = false,
  chartHeight = 260,
  table = true,
  tableRows = 6,
  tableColumns = 5,
}: LoadingSkeletonsProps) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-6">
      <span className="sr-only">Carregando os dados da tela.</span>
      {kpis > 0 ? <KpiSkeleton count={kpis} /> : null}
      {chart ? <ChartSkeleton height={chartHeight} /> : null}
      {table ? <TableSkeleton rows={tableRows} columns={tableColumns} /> : null}
    </div>
  )
}
