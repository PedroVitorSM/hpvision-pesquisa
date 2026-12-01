import { Hint } from '@/components/ui/tooltip'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { IrisLogo } from '@/components/ai/SparkIcon'
import { NavLink } from '@/components/ui/link'
import type { ConversationSummary } from '@/features/assistant/types'
import { cn } from '@/utils/cn'
import { formatDateTime, formatRelativeTime } from '@/utils/format'

export const BOTAO_DO_HISTORICO =
  'border-iris-borda bg-iris-painel text-iris-texto-2 hover:text-iris-texto hover:bg-iris-fundo-2 text-micro inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 font-medium transition-colors disabled:pointer-events-none disabled:opacity-40'

/** Vazio do histórico: diz o que falta e oferece o próximo passo. */
export function VazioDoHistorico({
  icone: Icone,
  titulo,
  descricao,
  acao,
}: {
  icone: LucideIcon
  titulo: string
  descricao: ReactNode
  acao: ReactNode
}) {
  return (
    <div className="border-iris-borda flex flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-12 text-center">
      <Icone className="text-iris-texto-3 size-6" aria-hidden="true" />
      <p className="text-body-sm text-iris-texto font-semibold">{titulo}</p>
      <p className="text-micro text-iris-texto-3 max-w-sm">{descricao}</p>
      <div className="mt-2">{acao}</div>
    </div>
  )
}

/** A grade de conversas: título, quando e quem respondeu. */
export function GradeDeConversas({
  itens,
  onApagar,
}: {
  itens: ConversationSummary[]
  /** Pede para apagar a conversa; a confirmação fica com a página. */
  onApagar?: (id: string) => void
}) {
  return (
    <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {itens.map((item) => {
        return (
          <li key={item.id} className="group relative">
            <NavLink
              to={`/iris/${item.id}`}
              className="border-iris-borda bg-iris-campo/50 shadow-card hover:bg-iris-campo hover:border-iris-borda-forte focus-visible:ring-ring flex h-full items-center gap-3 rounded-2xl border px-4 py-3.5 pr-12 transition-colors outline-none focus-visible:ring-2"
            >
              <IrisLogo size="sm" />
              <span className="min-w-0 flex-1">
                <span className="text-body-sm text-iris-texto line-clamp-2 block font-medium text-pretty">
                  {item.title}
                </span>
                <Hint content={formatDateTime(item.updatedAt)}>
                  <span className="text-micro text-iris-texto-3 block">
                    {formatRelativeTime(item.updatedAt)}
                  </span>
                </Hint>
              </span>
            </NavLink>
            {onApagar ? (
              <Hint content="Apagar conversa">
                <button
                  type="button"
                  onClick={() => onApagar(item.id)}
                  aria-label={`Apagar a conversa ${item.title}`}
                  className="text-iris-texto-3 hover:bg-tint-critical hover:text-tint-critical-fg focus-visible:ring-ring absolute top-2 right-2 flex size-10 items-center justify-center rounded-full opacity-70 transition-all hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none sm:top-3 sm:right-3 sm:size-8 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </Hint>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

interface PaginacaoProps {
  inicio: number
  quantos: number
  total: number
  totalSemFiltro: number
  filtrando: boolean
  paginaAtual: number
  totalPaginas: number
  paginasVisiveis: number[]
  irPara: (pagina: number) => void
}

export function PaginacaoDoHistorico({
  inicio,
  quantos,
  total,
  totalSemFiltro,
  filtrando,
  paginaAtual,
  totalPaginas,
  paginasVisiveis,
  irPara,
}: PaginacaoProps) {
  return (
    <nav
      aria-label="Páginas do histórico"
      className="flex flex-wrap items-center justify-between gap-3 pt-1"
    >
      <p className="text-micro text-iris-texto-3">
        {inicio + 1}–{inicio + quantos} de {total}
        {filtrando ? ` (filtradas de ${totalSemFiltro})` : null}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={BOTAO_DO_HISTORICO}
          aria-label="Página anterior"
          disabled={paginaAtual === 1}
          onClick={() => irPara(paginaAtual - 1)}
        >
          <ChevronLeft className="size-4" />
        </button>
        {paginasVisiveis.map((num) => (
          <button
            key={num}
            type="button"
            aria-label={`Página ${num}`}
            aria-current={num === paginaAtual ? 'page' : undefined}
            className={cn(
              BOTAO_DO_HISTORICO,
              'tabular-nums',
              num === paginaAtual &&
                'bg-primary text-primary-foreground border-primary pointer-events-none',
            )}
            onClick={() => irPara(num)}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          className={BOTAO_DO_HISTORICO}
          aria-label="Próxima página"
          disabled={paginaAtual === totalPaginas}
          onClick={() => irPara(paginaAtual + 1)}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  )
}
