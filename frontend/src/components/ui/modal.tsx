import type { ReactNode } from 'react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/utils/cn'

interface ModalProps {
  open?: boolean
  onOpenChange?: (aberto: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
}

/**
 * Modal padrão — `l` do chunk `modal` no gabarito.
 *
 * Título, descrição, corpo e rodapé num único componente: é o formato em que
 * todas as caixas da plataforma aparecem, e montá-las peça a peça deixava cada
 * tela com um arranjo diferente.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('sm:max-w-lg', className)}>
        <DialogHeader>
          <DialogTitle className="text-h3">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-small">{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="space-y-4 py-1">{children}</div>
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  )
}
