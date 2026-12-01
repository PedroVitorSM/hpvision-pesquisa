import { useState } from 'react'
import { motion } from 'motion/react'
import { ChevronDown, TriangleAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ApiError } from '@/services/apiClient'
import { cn } from '@/utils/cn'

interface ErrorStateProps {
  title?: string
  description?: string
  /** O erro da consulta. Um 429 troca o texto: não é falha do dado, é o limite de pedidos, e passa sozinho. */
  error?: unknown
  /** Texto técnico, revelado sob "Detalhes técnicos". */
  details?: string
  onRetry?: () => void
  className?: string
  compact?: boolean
}

/**
 * Estado de falha — `lp` do gabarito.
 *
 * Diferente do `EmptyState`, aqui há borda contínua e fundo: algo deu errado,
 * e a interface assume isso sem gritar. O detalhe técnico fica escondido até
 * ser pedido — o texto do servidor não é a primeira coisa que a pessoa deve
 * ler.
 */
export function ErrorState({
  title = 'Não foi possível carregar os dados.',
  description,
  error,
  details,
  onRetry,
  className,
  compact = false,
}: ErrorStateProps) {
  const [aberto, setAberto] = useState(false)
  const limiteDePedidos = error instanceof ApiError && error.status === 429
  const titulo = limiteDePedidos ? 'Muitos pedidos em sequência.' : title
  const descricao = limiteDePedidos
    ? 'Aguarde alguns instantes e tente de novo.'
    : (description ?? 'A consulta não foi concluída. Tente novamente em alguns instantes.')

  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        'border-border bg-surface flex flex-col items-center justify-center rounded-lg border text-center',
        compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-14',
        className,
      )}
    >
      <TriangleAlert
        className={cn('text-status-critical', compact ? 'size-5' : 'size-7')}
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="text-body-sm text-foreground font-semibold">{titulo}</p>
        {descricao ? (
          <p className="text-small text-foreground-secondary mx-auto max-w-sm">{descricao}</p>
        ) : null}
      </div>
      {onRetry ? (
        <Button variant="outline" size="toque" onClick={onRetry}>
          Tentar novamente
        </Button>
      ) : null}
      {details ? (
        <div className="w-full max-w-md">
          <button
            type="button"
            onClick={() => setAberto((atual) => !atual)}
            aria-expanded={aberto}
            className="text-micro text-foreground-muted hover:text-foreground-secondary mx-auto flex items-center gap-1"
          >
            <ChevronDown
              className={cn('size-3 transition-transform', aberto && 'rotate-180')}
              aria-hidden="true"
            />
            Detalhes técnicos
          </button>
          {aberto ? (
            <pre className="bg-surface-alt text-micro text-foreground-secondary mt-2 overflow-x-auto overscroll-x-contain rounded-md p-3 text-left">
              {details}
            </pre>
          ) : null}
        </div>
      ) : null}
    </motion.div>
  )
}
