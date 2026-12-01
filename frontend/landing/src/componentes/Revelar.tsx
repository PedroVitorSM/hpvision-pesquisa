import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'

/** Entra na tela com fade + subida curta; sem movimento para quem pediu. */
export function Revelar({ children, atraso = 0, className }: { children: ReactNode; atraso?: number; className?: string }) {
  const reduzir = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduzir ? false : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.8, delay: atraso, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

/**
 * O par do template ("MOVE / UNFIXED."): uma linha cheia e outra só contorno.
 * `linhas` alterna cheio, contorno, cheio… a partir da primeira.
 */
export function Par({ linhas, como: Tag = 'h2', className = '' }: { linhas: string[]; como?: 'h1' | 'h2' | 'p'; className?: string }) {
  return (
    <Tag className={`gigante ${className}`}>
      {linhas.map((l, i) => (
        <span key={l} className={`block ${i % 2 ? 'contorno' : ''}`}>
          {l}
        </span>
      ))}
    </Tag>
  )
}

/** Rótulo mono com barra, como "VOID SYSTEM / RELEASE 03". */
export function Rotulo({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`mono ${className}`}>{children}</p>
}

/** Etiqueta escura do template ("LOOKBOOK / DEPTH FIELD"), aqui em pílula. */
export function Etiqueta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`mono inline-flex rounded-full bg-tinta px-3.5 py-1.5 text-creme ${className}`}>{children}</span>
}
