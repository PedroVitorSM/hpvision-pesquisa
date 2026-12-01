import { Popover } from 'radix-ui'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'

import { SHEET_BOTTOM_CLASSES, SHEET_HEADER_CLASSES } from '@/components/motion/tokens'
import { PopupAlca, PopupFechar, movimentoDaCamada, useArrastarFolha } from '@/components/ui/popup'
import { useCamadaEmFolha } from '@/hooks/useIsMobile'
import { useLayer } from '@/hooks/useLayerStack'
import { cn } from '@/utils/cn'

/**
 * Painel ancorado.
 *
 * Mesma troca de forma do menu: no celular sobe do rodapé com alça e arrasto;
 * `ancorado` mantém a âncora mesmo em tela estreita.
 */

interface EstadoPopup {
  aberto: boolean
  mudar: (valor: boolean) => void
}

const EstadoContext = createContext<EstadoPopup>({ aberto: false, mudar: () => {} })

type RootProps = ComponentProps<typeof Popover.Root>

function PopoverRoot({ open, onOpenChange, ...props }: RootProps) {
  const [interno, setInterno] = useState(false)
  const aberto = open ?? interno

  const mudar = (valor: boolean) => {
    if (open === undefined) setInterno(valor)
    onOpenChange?.(valor)
  }

  return (
    <EstadoContext.Provider value={{ aberto, mudar }}>
      <Popover.Root data-slot="popover" open={open} onOpenChange={mudar} {...props} />
    </EstadoContext.Provider>
  )
}

function PopoverTrigger({ ...props }: ComponentProps<typeof Popover.Trigger>) {
  return <Popover.Trigger data-slot="popover-trigger" {...props} />
}

type ContentProps = ComponentProps<typeof Popover.Content> & {
  children: ReactNode
  /** Para a forma de folha mesmo no celular. */
  ancorado?: boolean
}

function PopoverContent({
  className,
  align = 'start',
  sideOffset = 6,
  ancorado = false,
  children,
  ...props
}: ContentProps) {
  const { aberto, mudar } = useContext(EstadoContext)
  const emFolha = useCamadaEmFolha() && !ancorado
  useLayer(aberto, () => mudar(false))

  const {
    ref,
    props: arrasto,
    iniciarPelaAlca,
  } = useArrastarFolha({
    ativo: emFolha && aberto,
    fechar: () => mudar(false),
  })

  return (
    <Popover.Portal forceMount>
      <AnimatePresence>
        {aberto ? (
          <>
            {emFolha ? (
              <motion.div
                key="popover-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => mudar(false)}
                className="fixed inset-0 z-[85] bg-black/40"
                aria-hidden="true"
              />
            ) : null}
            <Popover.Content
              key="conteudo"
              forceMount
              asChild
              align={align}
              sideOffset={sideOffset}
              collisionPadding={12}
              side="bottom"
              avoidCollisions={false}
              onEscapeKeyDown={(e) => e.preventDefault()}
              {...props}
            >
              <motion.div
                ref={ref}
                {...arrasto}
                {...movimentoDaCamada(emFolha)}
                data-hpv-folha={emFolha ? '' : undefined}
                className={cn(
                  'hpv-popup text-popover-foreground outline-hidden',
                  emFolha
                    ? cn('z-[90] pb-4', SHEET_BOTTOM_CLASSES, SHEET_HEADER_CLASSES)
                    : 'z-[90] max-h-(--radix-popover-content-available-height) w-72 origin-(--radix-popover-content-transform-origin) overflow-y-auto overscroll-contain p-4',
                  /* Em folha a largura e o raio vêm da folha; o className é só do PC. */
                  !emFolha && className,
                )}
              >
                {emFolha ? (
                  <PopupAlca onPointerDown={iniciarPelaAlca} className="pt-0 pb-3" />
                ) : null}
                {emFolha ? <PopupFechar className="top-3.5" onFechar={() => mudar(false)} /> : null}
                {emFolha ? <div className="h-11 shrink-0" aria-hidden="true" /> : null}
                {children}
              </motion.div>
            </Popover.Content>
          </>
        ) : null}
      </AnimatePresence>
    </Popover.Portal>
  )
}

export { PopoverRoot as Popover, PopoverTrigger, PopoverContent }
