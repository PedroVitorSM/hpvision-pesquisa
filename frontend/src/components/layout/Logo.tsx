import { LogoMark } from '@/components/layout/LogoMark'
import { cn } from '@/utils/cn'

/** Classe da palavra-marcada, a mesma que o gabarito usa (`tp`). */
export const MARCA = 'font-sans font-bold tracking-[0.013em]'

interface LogoProps {
  /** Recolhe só a palavra — o símbolo fica. É o que a barra lateral pede. */
  collapsed?: boolean
  className?: string
  nomeClassName?: string
  simboloClassName?: string
  variant?: 'auto' | 'light' | 'dark'
}

/**
 * Marca completa: símbolo + palavra.
 *
 * No gabarito a palavra é um wordmark WebGL (`op`, vendored "paper-shaders").
 * Aqui ela é texto — mesma classe, mesmo peso, sem o canvas. É a desvio
 * documentado em `reconstrucao/relatorio-fase1.md`: o shader (~1.500 linhas de
 * WebGL) não entra na Fase 1, e o texto é o que ele desenha.
 */
export function Logo({
  collapsed = false,
  className,
  nomeClassName,
  simboloClassName,
  variant,
}: LogoProps) {
  return (
    <span className={cn('flex min-w-0 items-center', className)}>
      <LogoMark variant={variant} className={cn('size-8 shrink-0', simboloClassName)} />
      <span
        aria-hidden="true"
        className={cn(
          MARCA,
          'text-h2 text-foreground overflow-hidden whitespace-nowrap',
          'transition-[max-width,opacity,margin] duration-200 ease-out',
          collapsed ? 'ml-0 max-w-0 opacity-0' : 'ml-2.5 max-w-[210px] opacity-100',
          nomeClassName,
        )}
      >
        HPVISION
      </span>
      <span className="sr-only">HPVISION</span>
    </span>
  )
}
