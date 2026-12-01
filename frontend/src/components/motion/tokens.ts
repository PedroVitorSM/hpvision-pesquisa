import type { HTMLMotionProps, Transition, Variants } from 'motion/react'

/**
 * Tokens de movimento (README → "Movimento").
 *
 * São os valores que a interface inteira usa: mesma curva, mesmas durações,
 * mesma mola. Onde houver dúvida sobre "quanto tempo", a resposta está aqui —
 * não em um número escrito à mão no componente.
 */

/** Curva de aceleração/desaceleração padrão. */
export const EASE: [number, number, number, number] = [0.22, 0.61, 0.36, 1]

/** Durações nomeadas, da mais rápida à mais lenta. */
export const DURATION = {
  instant: 0.12,
  fast: 0.18,
  base: 0.24,
  slow: 0.34,
} as const

/** Transição padrão: resposta rápida, sem mola. */
export const TRANSITION: Transition = { duration: DURATION.base, ease: EASE }

/** Transição curta — botões, estados de hover, troca de rótulo. */
export const FAST: Transition = { duration: DURATION.fast, ease: EASE }

/** Mola firme: painéis e elementos que precisam "assentar" sem quicar. */
export const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }

/** Entra de baixo para cima — o gesto base de lista e bloco de conteúdo. */
export const FADE_UP: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, y: 0, transition: TRANSITION },
  exit: { opacity: 0, transition: FAST },
}

/** Contêiner que escalona os filhos. */
export function staggerContainer(staggerChildren = 0.04, delayChildren = 0): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren, delayChildren } },
  }
}

/**
 * Pacote de movimento.
 *
 * No gabarito esses objetos não entram na prop `variants`: eles são ESPALHADOS
 * num elemento `motion` (`<motion.div {...FADE_VARIANTS} />`), por é que
 * `initial`, `animate`, `exit` e `transition` convivem no mesmo nível. Digitar
 * o pacote como `Variants` faria o TypeScript ler `transition` como o nome de
 * uma variante — que é exatamente o que ele não é.
 */
export type Movimento = Pick<HTMLMotionProps<'div'>, 'initial' | 'animate' | 'exit' | 'transition'>

/** Folha que sobe de baixo (sheet mobile). */
export const SHEET_CONTENT: Movimento = {
  initial: { y: 'calc(100% + 1rem)' },
  animate: { y: 0 },
  exit: { y: 'calc(100% + 1rem)' },
  transition: { type: 'spring', bounce: 0, duration: 0.42 },
}

/** Scrim atrás da folha. */
export const SHEET_OVERLAY: Movimento = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: DURATION.instant },
}

/** Folha e conteúdo no rodapé — classes do gabarito. */
export const SHEET_BOTTOM_CLASSES =
  'fixed! inset-x-3! top-auto! bottom-[max(0.75rem,env(safe-area-inset-bottom))]! max-h-[85dvh] w-auto! max-w-xl! mx-auto! overflow-y-auto overscroll-contain rounded-3xl pb-4'

export const SHEET_HEADER_CLASSES = 'px-5 pt-3'

/** Modal que assenta (scale + fade). */
export const DIALOG_VARIANTS: Movimento = {
  initial: { opacity: 0, scaleY: 0.66, scaleX: 0.98 },
  animate: { opacity: 1, scaleY: 1, scaleX: 1 },
  exit: { opacity: 0, scaleY: 0.72, scaleX: 0.99 },
  transition: {
    duration: DURATION.base,
    ease: EASE,
    opacity: { duration: DURATION.instant, ease: EASE },
  },
}

/** Popup centrado na tela. */
export const POPUP_VARIANTS: Movimento = {
  initial: { opacity: 0, scale: 0.96, x: '-50%', y: '-50%' },
  animate: { opacity: 1, scale: 1, x: '-50%', y: '-50%' },
  exit: { opacity: 0, scale: 0.97, x: '-50%', y: '-50%' },
  transition: { duration: DURATION.base, ease: EASE },
}

/** Só opacidade — overlay, chrome e superfícies que não se movem. */
export const FADE_VARIANTS: Movimento = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: DURATION.fast, ease: EASE },
}

/** Painel lateral por direção (side="right" | "left" | "top" | "bottom"). */
export const SIDE_VARIANTS: Record<string, Movimento> = {
  /* `+ 1rem`: a folha flutua a 0,75rem da borda e precisa sair inteira de cena. */
  right: {
    initial: { x: 'calc(100% + 1rem)' },
    animate: { x: 0 },
    exit: { x: 'calc(100% + 1rem)' },
  },
  left: {
    initial: { x: 'calc(-100% - 1rem)' },
    animate: { x: 0 },
    exit: { x: 'calc(-100% - 1rem)' },
  },
  top: {
    initial: { y: 'calc(-100% - 1rem)' },
    animate: { y: 0 },
    exit: { y: 'calc(-100% - 1rem)' },
  },
  bottom: {
    initial: { y: 'calc(100% + 1rem)' },
    animate: { y: 0 },
    exit: { y: 'calc(100% + 1rem)' },
  },
}

/** Transição de quem entra pela lateral. */
export const SIDE_TRANSITION: Transition = { duration: DURATION.slow, ease: EASE }

/** Escala suave — cards, avatares, popups pequenos. */
export const SCALE_VARIANTS: Movimento = {
  initial: { opacity: 0, scale: 0.94 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.96 },
  transition: { duration: DURATION.fast, ease: EASE },
}
