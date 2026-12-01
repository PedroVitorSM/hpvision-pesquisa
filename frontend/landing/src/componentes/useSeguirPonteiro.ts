import { useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import type { PointerEvent } from 'react'

/**
 * O "seguir o ponteiro" do template: a posição do mouse sobre o elemento vira
 * -1..1 nos dois eixos, suavizada por mola, e volta ao centro quando ele sai.
 * Toque e movimento reduzido ficam de fora, como no original.
 */
export function useSeguirPonteiro() {
  const reduzir = useReducedMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const mola = { stiffness: 110, damping: 18, mass: 0.6 }
  const sx = useSpring(x, mola)
  const sy = useSpring(y, mola)

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (reduzir || e.pointerType === 'touch') return
    const r = e.currentTarget.getBoundingClientRect()
    x.set(((e.clientX - r.left) / r.width - 0.5) * 2)
    y.set(((e.clientY - r.top) / r.height - 0.5) * 2)
  }
  const onPointerLeave = () => {
    x.set(0)
    y.set(0)
  }

  return { sx, sy, eventos: { onPointerMove, onPointerLeave } }
}
