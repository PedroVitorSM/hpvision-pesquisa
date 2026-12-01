import { Dialog } from 'radix-ui'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'

import { SIDE_TRANSITION, SIDE_VARIANTS } from '@/components/motion/tokens'
import { PopupAlca, useArrastarFolha } from '@/components/ui/popup'
import { useCamadaEmFolha } from '@/hooks/useIsMobile'
import { useLayer } from '@/hooks/useLayerStack'
import { cn } from '@/utils/cn'

/**
 * Folha lateral — `sheet-lio_twnK` do gabarito.
 *
 * Quatro lados, cada um com a sua entrada (`SIDE_VARIANTS`) e o seu encaixe de
 * borda: `right`/`left` são coladas de topo a base com uma das pontas arredondadas
 * só na parede que encostam; `bottom` é a exceção — é a única que precisa da alça
 * e do arrasto, porque é a única que a pessoa fecha com o polegar.
 *
 * `forceMount` em portal, overlay e conteúdo não é detalhe de implementação: é o
 * que permite ao `AnimatePresence` rodar a saída depois que o Radix já marcou a
 * folha como fechada. Sem isso, o painel sumiria antes de sair de cena.
 */
interface EstadoSheet {
  aberto: boolean
  mudar: (valor: boolean) => void
}

const EstadoContext = createContext<EstadoSheet>({ aberto: false, mudar: () => {} })

type RootProps = ComponentProps<typeof Dialog.Root> & {
  children?: ReactNode
}

function SheetRoot({ open, onOpenChange, children, ...props }: RootProps) {
  const [interno, setInterno] = useState(false)
  const aberto = open ?? interno

  const mudar = (valor: boolean) => {
    if (open === undefined) setInterno(valor)
    onOpenChange?.(valor)
  }
  // Camada: Esc fecha só a folha do topo da pilha.
  useLayer(aberto, () => mudar(false))

  return (
    <EstadoContext.Provider value={{ aberto, mudar }}>
      <Dialog.Root data-slot="sheet" open={aberto} onOpenChange={mudar} {...props}>
        {children}
      </Dialog.Root>
    </EstadoContext.Provider>
  )
}

function SheetTrigger({ ...props }: ComponentProps<typeof Dialog.Trigger>) {
  return <Dialog.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetPortal({ ...props }: ComponentProps<typeof Dialog.Portal>) {
  return <Dialog.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: ComponentProps<typeof Dialog.Overlay>) {
  return (
    <Dialog.Overlay data-slot="sheet-overlay" forceMount asChild {...props}>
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
  side?: 'right' | 'left' | 'top' | 'bottom'
  showCloseButton?: boolean
}

function SheetContent({
  className,
  children,
  side = 'right',
  showCloseButton = true,
  ...props
}: ContentProps) {
  const { aberto, mudar } = useContext(EstadoContext)
  const {
    ref,
    props: arrasto,
    iniciarPelaAlca,
  } = useArrastarFolha({
    ativo: side === 'bottom' && aberto,
    fechar: () => mudar(false),
  })

  return (
    <AnimatePresence>
      {aberto ? (
        <SheetPortal forceMount>
          <SheetOverlay />
          <Dialog.Content key="conteudo" forceMount asChild {...props}>
            <motion.div
              ref={ref}
              {...arrasto}
              {...SIDE_VARIANTS[side]}
              transition={SIDE_TRANSITION}
              data-folha={side === 'bottom' ? '' : undefined}
              className={cn(
                'hpv-popup group/folha fixed z-[80] flex flex-col gap-4 outline-hidden',
                /* Flutuantes: nenhum encosta na borda da tela. */
                side === 'right' &&
                  'inset-y-3 right-3 h-[calc(100dvh-1.5rem)] w-3/4 rounded-2xl sm:max-w-md',
                side === 'left' &&
                  'inset-y-3 left-3 h-[calc(100dvh-1.5rem)] w-3/4 rounded-2xl sm:max-w-md',
                side === 'top' && 'inset-x-3 top-3 h-auto rounded-2xl',
                side === 'bottom' && 'inset-x-3 bottom-3 h-auto rounded-2xl',
                className,
              )}
            >
              {side === 'bottom' ? <PopupAlca onPointerDown={iniciarPelaAlca} /> : null}
              {children}
              {showCloseButton ? (
                <Dialog.Close
                  data-slot="sheet-close"
                  className={cn(
                    'focus-visible:ring-ring border-border text-foreground-secondary hover:bg-accent hover:text-foreground absolute z-20 flex size-9 items-center justify-center rounded-full border transition-colors focus:outline-hidden focus-visible:ring-2',
                    side === 'bottom' ? 'top-4 left-4' : 'top-4 right-4',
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
        </SheetPortal>
      ) : null}
    </AnimatePresence>
  )
}

function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn(
        'border-border flex flex-col gap-1.5 border-b p-5',
        'group-data-[folha]/folha:px-14 group-data-[folha]/folha:pt-5 group-data-[folha]/folha:pb-3',
        'group-data-[folha]/folha:[&_[data-slot=sheet-title]]:text-center',
        className,
      )}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('border-border mt-auto flex flex-col gap-2 border-t p-5', className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: ComponentProps<typeof Dialog.Title>) {
  return (
    <Dialog.Title
      data-slot="sheet-title"
      className={cn('text-h3 text-foreground font-semibold', className)}
      {...props}
    />
  )
}

function SheetDescription({ className, ...props }: ComponentProps<typeof Dialog.Description>) {
  return (
    <Dialog.Description
      data-slot="sheet-description"
      className={cn('text-small text-foreground-secondary', className)}
      {...props}
    />
  )
}

/** Atalho: `true` quando o aparelho pede folha no lugar de painel lateral. */
export function useFolhaInferior() {
  return useCamadaEmFolha()
}

const SheetClose = Dialog.Close

export {
  SheetRoot as Sheet,
  SheetClose,
  SheetTrigger,
  SheetPortal,
  SheetOverlay,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
