import { Dialog } from 'radix-ui'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'

import { SHEET_BOTTOM_CLASSES, SHEET_HEADER_CLASSES } from '@/components/motion/tokens'
import { Button } from '@/components/ui/button'
import { PopupAlca, movimentoDialogo, useArrastarFolha } from '@/components/ui/popup'
import { useLayer } from '@/hooks/useLayerStack'
import { cn } from '@/utils/cn'

/**
 * Diálogo.
 *
 * No celular vira folha inferior, com alça e arrasto; no computador nasce
 * centralizado na tela. `group/folha` é o que permite ao cabeçalho e ao título
 * mudarem de alinhamento conforme a forma.
 */

interface EstadoPopup {
  aberto: boolean
  mudar: (valor: boolean) => void
}

const EstadoContext = createContext<EstadoPopup>({ aberto: false, mudar: () => {} })

type RootProps = ComponentProps<typeof Dialog.Root>

function DialogRoot({ open, onOpenChange, ...props }: RootProps) {
  const [interno, setInterno] = useState(false)
  const aberto = open ?? interno

  const mudar = (valor: boolean) => {
    if (open === undefined) setInterno(valor)
    onOpenChange?.(valor)
  }
  // Camada: Esc fecha só o diálogo do topo da pilha.
  useLayer(aberto, () => mudar(false))

  return (
    <EstadoContext.Provider value={{ aberto, mudar }}>
      <Dialog.Root data-slot="dialog" open={open} onOpenChange={mudar} {...props} />
    </EstadoContext.Provider>
  )
}

function DialogPortal({ ...props }: ComponentProps<typeof Dialog.Portal>) {
  return <Dialog.Portal data-slot="dialog-portal" {...props} />
}

function DialogOverlay({ className, ...props }: ComponentProps<typeof Dialog.Overlay>) {
  return (
    <Dialog.Overlay data-slot="dialog-overlay" forceMount asChild {...props}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
        className={cn('fixed inset-0 z-[70] bg-black/35', className)}
      />
    </Dialog.Overlay>
  )
}

type ContentProps = ComponentProps<typeof Dialog.Content> & {
  children: ReactNode
  showCloseButton?: boolean
}

function DialogContent({ className, children, showCloseButton = true, ...props }: ContentProps) {
  const { aberto, mudar } = useContext(EstadoContext)
  const emFolha = false
  const {
    ref,
    props: arrasto,
    iniciarPelaAlca,
  } = useArrastarFolha({
    ativo: emFolha && aberto,
    fechar: () => mudar(false),
  })

  return (
    <AnimatePresence>
      {aberto ? (
        <DialogPortal forceMount>
          <DialogOverlay />
          <Dialog.Content key="conteudo" forceMount asChild {...props}>
            <motion.div
              ref={ref}
              {...arrasto}
              {...movimentoDialogo(emFolha)}
              data-folha={emFolha ? '' : undefined}
              className={cn(
                'hpv-popup group/folha shadow-raised border-border/80 z-[80] grid gap-5 border outline-none [&>*]:min-w-0',
                emFolha
                  ? cn(
                      'z-[80] flex flex-col gap-3 overflow-hidden',
                      SHEET_BOTTOM_CLASSES,
                      SHEET_HEADER_CLASSES,
                    )
                  : 'fixed top-[50%] left-[50%] w-full max-w-[calc(100%-2rem)] rounded-2xl p-6 sm:max-w-lg sm:p-7',
                className,
              )}
            >
              {emFolha ? <PopupAlca onPointerDown={iniciarPelaAlca} className="pt-0 pb-3" /> : null}
              {children}
              {showCloseButton ? (
                <Dialog.Close
                  data-slot="dialog-close"
                  className={cn(
                    'focus-visible:ring-ring text-foreground-secondary hover:text-foreground bg-surface-sunken hover:bg-surface-alt absolute z-20 flex size-8 items-center justify-center rounded-full transition-colors focus:outline-hidden focus-visible:ring-2 disabled:pointer-events-none',
                    emFolha ? 'top-4 left-3 size-11' : 'top-5 right-5',
                  )}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                    aria-hidden="true"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                  <span className="sr-only">Fechar</span>
                </Dialog.Close>
              ) : null}
            </motion.div>
          </Dialog.Content>
        </DialogPortal>
      ) : null}
    </AnimatePresence>
  )
}

function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'flex flex-col gap-2 text-center sm:text-left',
        'group-data-[folha]/folha:px-5 group-data-[folha]/folha:pt-5',
        'group-data-[folha]/folha:[&_[data-slot=dialog-title]]:px-9',
        'group-data-[folha]/folha:[&_[data-slot=dialog-title]]:text-center',
        className,
      )}
      {...props}
    />
  )
}

type FooterProps = ComponentProps<'div'> & {
  showCloseButton?: boolean
}

function DialogFooter({ className, showCloseButton = false, children, ...props }: FooterProps) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    >
      {children}
      {showCloseButton ? (
        <Dialog.Close asChild>
          <Button variant="outline">Fechar</Button>
        </Dialog.Close>
      ) : null}
    </div>
  )
}

function DialogTitle({ className, ...props }: ComponentProps<typeof Dialog.Title>) {
  return (
    <Dialog.Title
      data-slot="dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }: ComponentProps<typeof Dialog.Description>) {
  return (
    <Dialog.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  )
}

const DialogClose = Dialog.Close

export {
  DialogRoot as Dialog,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
}
