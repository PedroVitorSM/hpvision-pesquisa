import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import type { Variants } from 'motion/react'

import { DURATION, EASE, FADE_UP, TRANSITION, staggerContainer } from '@/components/motion/tokens'

/**
 * Blocos de movimento reutilizáveis.
 *
 * São wrappers finos sobre `motion/react`: o comportamento mora aqui, o token
 * mora em `tokens.ts`, e a página só escolhe onde usar. Nenhuma tela escreve
 * duração própria.
 */

/** Envolvente de rota com animação cinematográfica de entrada suave e saída limpa. */
export function PageTransition({
  children,
  telaCheia = false,
  routeKey,
}: {
  children: ReactNode
  telaCheia?: boolean
  routeKey?: string
}) {
  const reduzir = useReducedMotion()
  /* Entra e sai por esmaecimento e um leve zoom — sem deslocamento vertical:
     a tela abre no lugar, não sobe de baixo. */
  return (
    <motion.div
      key={routeKey}
      initial={reduzir ? { opacity: 1 } : { opacity: 0, scale: 0.992 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={reduzir ? { opacity: 0 } : { opacity: 0, scale: 0.996 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={
        telaCheia
          ? 'flex h-full w-full flex-col'
          : 'mx-auto flex min-h-full w-full max-w-[1680px] flex-col'
      }
    >
      {children}
    </motion.div>
  )
}

/** Entra com escalonamento entre os filhos. */
export function Stagger({
  children,
  stagger,
  delay,
  className,
  asList = false,
}: {
  children: ReactNode
  stagger?: number
  delay?: number
  className?: string
  asList?: boolean
}) {
  const Tag = asList ? motion.ul : motion.div
  return (
    <Tag
      initial="hidden"
      animate="visible"
      variants={staggerContainer(stagger, delay)}
      className={className}
    >
      {children}
    </Tag>
  )
}

/** Filho de um `Stagger` — herda as variantes por padrão. */
export function StaggerItem({
  children,
  className,
  asListItem = false,
  variants = FADE_UP,
}: {
  children: ReactNode
  className?: string
  asListItem?: boolean
  variants?: Variants
}) {
  const Tag = asListItem ? motion.li : motion.div
  return (
    <Tag variants={variants} className={className}>
      {children}
    </Tag>
  )
}

/** Entra quando o elemento aparece na viewport, uma única vez. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={FADE_UP}
      transition={{ ...TRANSITION, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * Eleva 3px no hover. `disabled` devolve o bloco estático.
 *
 * Quem sobe é o miolo; a caixa que recebe o mouse fica parada. Subindo a caixa
 * inteira, o cursor perto da borda de baixo saía dela, o cartão descia, entrava
 * de novo — e tremia sem parar.
 */
export function Lift({
  children,
  className,
  disabled = false,
}: {
  children: ReactNode
  className?: string
  disabled?: boolean
}) {
  if (disabled)
    return <div className={['h-full', className].filter(Boolean).join(' ')}>{children}</div>

  return (
    <motion.div
      className={['h-full', className].filter(Boolean).join(' ')}
      initial="parado"
      whileHover="erguido"
    >
      <motion.div
        className="h-full"
        variants={{ parado: { y: 0 }, erguido: { y: -3 } }}
        transition={{ duration: DURATION.fast, ease: EASE }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

/**
 * Número que conta até o valor.
 *
 * Com "menos movimento" no sistema, ou sem valor, mostra o texto final na hora:
 * a animação é enfeite, o número é a informação.
 */
export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number | null
  format: (value: number | null) => string
  className?: string
}) {
  const reduced = useReducedMotion()
  /* Nasce no próprio valor: contar do zero a cada tela aberta era movimento
     em todo canto; só uma MUDANÇA de valor (filtro, período) anima. */
  const motionValue = useMotionValue(value ?? 0)
  const texto = useTransform(motionValue, (atual: number) => format(atual))

  useEffect(() => {
    if (value === null || reduced) return
    const controls = animate(motionValue, value, {
      duration: DURATION.slow * 2,
      ease: EASE,
    })
    return () => controls.stop()
  }, [motionValue, reduced, value])

  if (value === null || reduced) {
    return <span className={className}>{format(value)}</span>
  }

  return <motion.span className={className}>{texto}</motion.span>
}

/* ------------------------------------------------------------ Disclosure */

interface DisclosureValue {
  aberto: boolean
  mudar: (aberto: boolean) => void
}

const DisclosureContext = createContext<DisclosureValue>({ aberto: false, mudar: () => {} })

export function useDisclosureAberto(): boolean {
  return useContext(DisclosureContext).aberto
}

export function useDisclosureMudar(): (aberto: boolean) => void {
  return useContext(DisclosureContext).mudar
}

export function useDisclosureFechar(): () => void {
  const { mudar } = useContext(DisclosureContext)
  return () => mudar(false)
}

/**
 * Estado aberto/fechado compartilhado por um painel e seus gatilhos.
 *
 * `open` opcional: controlado quando existe, interno quando não existe — os
 * dois caminhos passam pelo mesmo contexto, então gatilho e painel nunca ficam
 * com ideias diferentes sobre o estado.
 */
export function Disclosure({
  open,
  onOpenChange,
  render,
}: {
  open?: boolean
  onOpenChange?: (aberto: boolean) => void
  render: (props: { open: boolean; onOpenChange: (aberto: boolean) => void }) => ReactNode
}) {
  const [interno, setInterno] = useState(false)
  const aberto = open ?? interno

  const mudar = (valor: boolean) => {
    if (open === undefined) setInterno(valor)
    onOpenChange?.(valor)
  }

  return (
    <DisclosureContext.Provider value={{ aberto, mudar }}>
      {render({ open: aberto, onOpenChange: mudar })}
    </DisclosureContext.Provider>
  )
}

export {
  DURATION,
  EASE,
  FADE_UP,
  FAST,
  TRANSITION,
  staggerContainer,
  SPRING,
  SHEET_CONTENT,
  SHEET_OVERLAY,
  SHEET_BOTTOM_CLASSES,
  SHEET_HEADER_CLASSES,
  DIALOG_VARIANTS,
  POPUP_VARIANTS,
  FADE_VARIANTS,
  SIDE_VARIANTS,
  SIDE_TRANSITION,
  SCALE_VARIANTS,
} from '@/components/motion/tokens'
