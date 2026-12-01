import { DropdownMenu } from 'radix-ui'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'

import { SHEET_BOTTOM_CLASSES, SHEET_HEADER_CLASSES } from '@/components/motion/tokens'
import { PopupAlca, PopupFechar, movimentoDaCamada, useArrastarFolha } from '@/components/ui/popup'
import { useCamadaEmFolha } from '@/hooks/useIsMobile'
import { useLayer } from '@/hooks/useLayerStack'
import { cn } from '@/utils/cn'

/**
 * Menu flutuante.
 *
 * No celular ele não ancora no gatilho: sobe do rodapé como folha, com alça e
 * arrasto para fechar. `ancorado` força a forma do computador, que é o que a
 * notificação e o menu do usuário pedem em telas estreitas.
 */

interface EstadoPopup {
  aberto: boolean
  mudar: (valor: boolean) => void
}

const EstadoContext = createContext<EstadoPopup>({ aberto: false, mudar: () => {} })

type RootProps = ComponentProps<typeof DropdownMenu.Root>

function DropdownMenuRoot({ open, onOpenChange, ...props }: RootProps) {
  const [interno, setInterno] = useState(false)
  const aberto = open ?? interno

  const mudar = (valor: boolean) => {
    if (open === undefined) setInterno(valor)
    onOpenChange?.(valor)
  }
  // Camada: Esc fecha só o menu do topo da pilha.
  useLayer(aberto, () => mudar(false))

  return (
    <EstadoContext.Provider value={{ aberto, mudar }}>
      <DropdownMenu.Root data-slot="dropdown-menu" open={open} onOpenChange={mudar} {...props} />
    </EstadoContext.Provider>
  )
}

function DropdownMenuTrigger({ ...props }: ComponentProps<typeof DropdownMenu.Trigger>) {
  return <DropdownMenu.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

type ContentProps = ComponentProps<typeof DropdownMenu.Content> & {
  children: ReactNode
  /** Força a forma de folha mesmo no celular. */
  ancorado?: boolean
}

function DropdownMenuContent({
  className,
  sideOffset = 8,
  ancorado = false,
  children,
  ...props
}: ContentProps) {
  const { aberto, mudar } = useContext(EstadoContext)
  const emFolha = useCamadaEmFolha() && !ancorado
  const {
    ref,
    props: arrasto,
    iniciarPelaAlca,
  } = useArrastarFolha({
    ativo: emFolha && aberto,
    fechar: () => mudar(false),
  })

  return (
    <DropdownMenu.Portal forceMount>
      <AnimatePresence>
        {aberto ? (
          <DropdownMenu.Content
            key="conteudo"
            forceMount
            asChild
            sideOffset={sideOffset}
            collisionPadding={12}
            side="bottom"
            avoidCollisions={false}
            {...props}
          >
            <motion.div
              ref={ref}
              {...arrasto}
              {...movimentoDaCamada(emFolha)}
              data-hpv-folha={emFolha ? '' : undefined}
              className={cn(
                'hpv-popup text-popover-foreground overflow-x-hidden',
                emFolha
                  ? cn(SHEET_BOTTOM_CLASSES, 'z-[90] pb-2', SHEET_HEADER_CLASSES)
                  : 'z-[90] max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-y-auto p-1.5',
                /* Em folha a largura e o raio vêm da folha; o className é só do PC. */
                !emFolha && className,
              )}
            >
              {emFolha ? <PopupAlca onPointerDown={iniciarPelaAlca} className="pt-0 pb-3" /> : null}
              {emFolha ? <PopupFechar className="top-3.5" onFechar={() => mudar(false)} /> : null}
              {emFolha ? <div className="h-11 shrink-0" aria-hidden="true" /> : null}
              {children}
            </motion.div>
          </DropdownMenu.Content>
        ) : null}
      </AnimatePresence>
    </DropdownMenu.Portal>
  )
}

function DropdownMenuItem({
  className,
  inset,
  variant = 'default',
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & {
  variant?: 'default' | 'destructive'
  /** Recuo à esquerda — item sob um grupo com título. */
  inset?: boolean
}) {
  return (
    <DropdownMenu.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        'focus:bg-accent focus:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20 [&_svg:not([class*="text-"])]:text-muted-foreground data-[variant=destructive]:*:[svg]:text-destructive! relative flex min-h-9 cursor-default items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
        className,
      )}
      {...props}
    />
  )
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: ComponentProps<typeof DropdownMenu.Label> & { inset?: boolean }) {
  return (
    <DropdownMenu.Label
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn('px-2 py-1.5 text-sm font-medium data-[inset]:pl-8', className)}
      {...props}
    />
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Separator>) {
  return (
    <DropdownMenu.Separator
      data-slot="dropdown-menu-separator"
      className={cn('bg-border -mx-1 my-1 h-px', className)}
      {...props}
    />
  )
}

export {
  DropdownMenuRoot as DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
}
