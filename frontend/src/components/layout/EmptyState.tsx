import { motion } from 'motion/react'
import { Inbox } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

interface EmptyStateProps {
  title: string
  description?: ReactNode
  /** Ícone do estado — `icon` do `cp` do gabarito. */
  icon?: LucideIcon
  action?: ReactNode
  className?: string
  /** Versão de uso em painel: menos respiro, ícone menor. */
  compact?: boolean
}

/**
 * Estado vazio — `cp` do gabarito.
 *
 * A borda tracejada e a ausência de fundo são o sinal: não há erro aqui, só
 * nada a mostrar ainda.
 */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        'border-border flex flex-col items-center justify-center rounded-lg border border-dashed text-center',
        compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-14',
        className,
      )}
    >
      <Icon
        className={cn('text-foreground-muted', compact ? 'size-5' : 'size-7')}
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="text-body-sm text-foreground font-semibold">{title}</p>
        {description ? (
          <p className="text-small text-foreground-secondary mx-auto max-w-sm">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </motion.div>
  )
}
