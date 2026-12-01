import { useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'

import { cn } from '@/utils/cn'

/*
 * Pontos da marca em meio-tom: [cx, cy, r] numa caixa de 512. Saem do mesmo
 * desenho que `frontend/landing/scripts/marca.mjs` gera para o favicon e o
 * `.webp`; a ordem é a da entrada animada (`--i`) do preloader.
 */
const PONTOS: readonly (readonly [number, number, number])[] = [
  [102.2, 132.9, 14.0],
  [132.9, 102.2, 14.1],
  [71.4, 194.5, 13.5],
  [102.2, 163.7, 14.5],
  [132.9, 132.9, 14.7],
  [163.7, 102.2, 14.6],
  [194.5, 71.4, 13.8],
  [132.9, 163.7, 14.6],
  [163.7, 132.9, 14.7],
  [71.4, 225.2, 13.3],
  [102.2, 194.5, 14.2],
  [194.5, 102.2, 14.5],
  [225.2, 71.4, 13.7],
  [71.4, 256.0, 12.7],
  [102.2, 225.2, 13.8],
  [132.9, 194.5, 14.3],
  [163.7, 163.7, 14.5],
  [194.5, 132.9, 14.5],
  [225.2, 102.2, 14.1],
  [256.0, 71.4, 13.2],
  [132.9, 225.2, 13.8],
  [163.7, 194.5, 14.1],
  [194.5, 163.7, 14.2],
  [225.2, 132.9, 14.0],
  [71.4, 286.8, 11.8],
  [102.2, 256.0, 13.1],
  [256.0, 102.2, 13.5],
  [286.8, 71.4, 12.4],
  [71.4, 317.5, 10.5],
  [102.2, 286.8, 12.3],
  [132.9, 256.0, 13.1],
  [163.7, 225.2, 13.6],
  [194.5, 194.5, 13.8],
  [225.2, 163.7, 13.7],
  [256.0, 132.9, 13.5],
  [286.8, 102.2, 12.8],
  [317.5, 71.4, 11.2],
  [132.9, 286.8, 12.3],
  [163.7, 256.0, 12.9],
  [194.5, 225.2, 13.2],
  [225.2, 194.5, 13.3],
  [256.0, 163.7, 13.2],
  [286.8, 132.9, 12.8],
  [102.2, 317.5, 11.3],
  [317.5, 102.2, 11.9],
  [102.2, 348.3, 10.0],
  [132.9, 317.5, 11.4],
  [163.7, 286.8, 12.1],
  [194.5, 256.0, 12.5],
  [225.2, 225.2, 12.7],
  [256.0, 194.5, 12.7],
  [286.8, 163.7, 12.5],
  [317.5, 132.9, 11.9],
  [348.3, 102.2, 10.7],
  [132.9, 348.3, 10.2],
  [163.7, 317.5, 11.2],
  [194.5, 286.8, 11.7],
  [225.2, 256.0, 12.0],
  [256.0, 225.2, 12.1],
  [286.8, 194.5, 12.0],
  [317.5, 163.7, 11.6],
  [348.3, 132.9, 10.8],
  [102.2, 379.1, 7.8],
  [379.1, 102.2, 8.7],
  [132.9, 379.1, 8.7],
  [163.7, 348.3, 10.1],
  [194.5, 317.5, 10.8],
  [225.2, 286.8, 11.2],
  [256.0, 256.0, 11.4],
  [286.8, 225.2, 11.4],
  [317.5, 194.5, 11.2],
  [348.3, 163.7, 10.6],
  [379.1, 132.9, 9.4],
  [132.9, 409.8, 6.2],
  [163.7, 379.1, 8.7],
  [194.5, 348.3, 9.7],
  [225.2, 317.5, 10.3],
  [256.0, 286.8, 10.6],
  [286.8, 256.0, 10.7],
  [317.5, 225.2, 10.6],
  [348.3, 194.5, 10.2],
  [379.1, 163.7, 9.3],
  [409.8, 132.9, 6.9],
  [163.7, 409.8, 6.6],
  [194.5, 379.1, 8.3],
  [225.2, 348.3, 9.2],
  [256.0, 317.5, 9.6],
  [286.8, 286.8, 9.9],
  [317.5, 256.0, 9.8],
  [348.3, 225.2, 9.5],
  [379.1, 194.5, 8.9],
  [409.8, 163.7, 7.5],
  [194.5, 409.8, 6.3],
  [225.2, 379.1, 7.8],
  [256.0, 348.3, 8.5],
  [286.8, 317.5, 8.8],
  [317.5, 286.8, 8.9],
  [348.3, 256.0, 8.8],
  [379.1, 225.2, 8.3],
  [409.8, 194.5, 7.2],
  [194.5, 440.6, 6.2],
  [225.2, 409.8, 6.2],
  [256.0, 379.1, 7.0],
  [286.8, 348.3, 7.6],
  [379.1, 256.0, 7.4],
  [409.8, 225.2, 6.5],
  [440.6, 194.5, 6.2],
  [225.2, 440.6, 6.2],
  [256.0, 409.8, 6.2],
  [286.8, 379.1, 6.2],
  [409.8, 256.0, 6.2],
  [440.6, 225.2, 6.2],
  [256.0, 440.6, 6.2],
  [286.8, 409.8, 6.2],
  [409.8, 286.8, 6.2],
  [440.6, 256.0, 6.2],
  [286.8, 440.6, 6.2],
  [317.5, 409.8, 6.2],
  [440.6, 286.8, 6.2],
  [317.5, 440.6, 6.2],
]

/**
 * A marca em SVG estático — `Zp` do gabarito (2026-10-21).
 *
 * Substituiu a esfera de capsômeros que girava a cada quadro em JS: era ela
 * que fazia o preloader travar. Os pontos herdam a cor do texto; o alvo azul é
 * a cor fixa da marca. `--i` e `hpv-alvo` só ganham movimento dentro do
 * preloader (`Preloader`).
 */
export function MarcaPontilhada() {
  return (
    <svg
      viewBox="0 0 512 512"
      className="text-foreground size-full"
      aria-hidden="true"
      focusable="false"
    >
      {PONTOS.map(([cx, cy, r], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={r}
          fill="currentColor"
          style={{ '--i': i } as CSSProperties}
        />
      ))}
      <circle cx={380} cy={356} r={14} fill="#2a78d6" className="hpv-alvo" />
    </svg>
  )
}

/** Larguras do carregamento por tamanho — `Im` do gabarito. */
const LARGURAS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-[clamp(7rem,22vw,9rem)]',
  md: 'w-[clamp(11.25rem,30vw,12.5rem)]',
  lg: 'w-[clamp(11.25rem,34vw,14rem)]',
}

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  /** Toma a tela inteira, por cima de tudo. */
  fullscreen?: boolean
  label?: string
  /** Imagem da marca no lugar do desenho — com queda para o desenho. */
  arte?: string
  className?: string
}

/**
 * Carregamento com a marca — `Lm` do gabarito.
 *
 * A marca respira (escala 1 → 1,03 → 1) num ciclo de quatro segundos; com
 * movimento reduzido ela fica parada.
 */
export function Spinner({ size = 'md', fullscreen = false, label, arte, className }: SpinnerProps) {
  const [temArte, setTemArte] = useState(!!arte)
  const reduzirMovimento = useReducedMotion() ?? false
  const respirar = reduzirMovimento ? { scale: 1 } : { scale: [1, 1.03, 1] }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label ?? 'Carregando'}
      className={cn(
        'grid place-items-center',
        fullscreen && 'bg-background fixed inset-0 z-[70]',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-5">
        <motion.div
          className={cn('aspect-square', LARGURAS[size])}
          animate={respirar}
          transition={
            reduzirMovimento
              ? { duration: 0 }
              : { duration: 4, repeat: Infinity, ease: 'easeInOut' }
          }
          aria-hidden="true"
        >
          {temArte && arte ? (
            <img
              src={arte}
              alt=""
              className="size-full object-contain"
              onError={() => setTemArte(false)}
              onLoad={(evento) => {
                if (!evento.currentTarget.naturalWidth) setTemArte(false)
              }}
            />
          ) : (
            <MarcaPontilhada />
          )}
        </motion.div>
        {label ? (
          <p className="text-small text-foreground-secondary font-medium tracking-wide">{label}</p>
        ) : null}
      </div>
    </div>
  )
}

interface LoadingProps {
  /** `screen` cobre tudo; `overlay` fica sobre a área de conteúdo; `page` é o corpo. */
  variant?: 'page' | 'screen' | 'overlay'
  className?: string
}

/** Cobertura de carregamento por superfície — `Rm` do gabarito. */
export function Loading({ variant = 'page', className }: LoadingProps) {
  return (
    <div
      className={cn(
        'grid place-items-center',
        variant === 'screen' && 'bg-background min-h-dvh',
        variant === 'overlay' && 'bg-background fixed inset-0 z-[60]',
        variant === 'page' && 'min-h-[60vh] w-full',
        className,
      )}
    >
      <Spinner size={variant === 'page' ? 'md' : 'lg'} />
    </div>
  )
}
