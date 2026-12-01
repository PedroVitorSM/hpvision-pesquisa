import { Slot, Tooltip } from 'radix-ui'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, forwardRef, useContext, useState } from 'react'
import type { ComponentProps, HTMLAttributes, ReactElement, ReactNode } from 'react'

import { SCALE_VARIANTS } from '@/components/motion/tokens'
import { useMediaQuery } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'

/**
 * Dica de hover.
 *
 * `TooltipProvider` fica na raiz (`AppProviders`) com `delayDuration={200}`;
 * daí para baixo o componente só abre, fecha e desenha. O conteúdo só entra na
 * árvore quando a dica abre — `AnimatePresence` é o que o mantém vivo durante a
 * saída, porque o Radix desmonta o nó assim que `open` vira `false`.
 */

type TooltipProviderProps = ComponentProps<typeof Tooltip.Provider>

function TooltipProvider({ delayDuration = 0, ...props }: TooltipProviderProps) {
  return <Tooltip.Provider data-slot="tooltip-provider" delayDuration={delayDuration} {...props} />
}

const AbertoContext = createContext(false)

type TooltipRootProps = ComponentProps<typeof Tooltip.Root>

function TooltipRoot({ open, onOpenChange, ...props }: TooltipRootProps) {
  const [interno, setInterno] = useState(false)
  /* Dica de hover não existe no toque: sem mouse, ela ficava presa depois do toque no botão. */
  const semMouse = useMediaQuery('(hover: none)')
  const aberto = !semMouse && (open ?? interno)

  return (
    <AbertoContext.Provider value={aberto}>
      <Tooltip.Root
        data-slot="tooltip"
        open={semMouse ? false : open}
        onOpenChange={(valor) => {
          if (open === undefined) setInterno(valor)
          onOpenChange?.(valor)
        }}
        {...props}
      />
    </AbertoContext.Provider>
  )
}

function TooltipTrigger({ ...props }: ComponentProps<typeof Tooltip.Trigger>) {
  return <Tooltip.Trigger data-slot="tooltip-trigger" {...props} />
}

type TooltipContentProps = ComponentProps<typeof Tooltip.Content> & {
  children: ReactNode
}

function TooltipContent({ className, sideOffset = 6, children, ...props }: TooltipContentProps) {
  const aberto = useContext(AbertoContext)

  return (
    <AnimatePresence>
      {aberto ? (
        <Tooltip.Portal forceMount>
          <Tooltip.Content
            data-slot="tooltip-content"
            sideOffset={sideOffset}
            collisionPadding={12}
            avoidCollisions
            forceMount
            asChild
            {...props}
          >
            <motion.div
              {...SCALE_VARIANTS}
              className={cn(
                'hpv-popup text-foreground shadow-raised z-[100] max-h-[min(60dvh,24rem)] w-fit max-w-[min(22rem,calc(100vw-2rem))] origin-(--radix-tooltip-content-transform-origin) overflow-visible rounded-xl px-3.5 py-1.5 text-xs font-medium text-pretty',
                className,
              )}
            >
              {children}
              <Tooltip.Arrow
                width={10}
                height={5}
                className="z-[100]"
                style={{ fill: 'var(--hpv-popup-bg, var(--hpv-surface))' }}
              />
            </motion.div>
          </Tooltip.Content>
        </Tooltip.Portal>
      ) : null}
    </AnimatePresence>
  )
}

/** Dica compartilhada sem adicionar caixas ao layout; preserva refs e gatilhos compostos. */
export const Hint = forwardRef<
  HTMLElement,
  Omit<HTMLAttributes<HTMLElement>, 'content'> & {
    content?: ReactNode
    children: ReactElement
    side?: ComponentProps<typeof Tooltip.Content>['side']
  }
>(function Hint({ content, children, side = 'top', ...props }, ref) {
  if (content == null || content === '')
    return (
      <Slot.Slot ref={ref} {...props}>
        {children}
      </Slot.Slot>
    )
  return (
    <TooltipRoot>
      <TooltipTrigger asChild>
        <Slot.Slot ref={ref} {...props}>
          {children}
        </Slot.Slot>
      </TooltipTrigger>
      <TooltipContent side={side}>{content}</TooltipContent>
    </TooltipRoot>
  )
})

export { TooltipProvider, TooltipRoot as Tooltip, TooltipTrigger, TooltipContent }
