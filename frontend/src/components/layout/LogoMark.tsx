import { cn } from '@/utils/cn'

/**
 * A marca do HPVISION — os pontos do favicon, em vetor (pedido de 2026-10-24).
 *
 * Antes era a arte em imagem (`/marca/*.webp`, 1024 px), que em 28–40 px saía
 * granulada, e vinha dentro de um quadro redondo. Agora é o desenho do
 * `favicon.svg`: 33 pontos na cor do texto (seguem o tema sozinhos) e o ponto
 * azul de destaque. A versão antiga está em
 * `HPVISION-arquivo/2026-10-24-logo-raster/`.
 */
const PONTOS: readonly (readonly [number, number, number])[] = [
  [84.6, 198.9, 25.9],
  [84.6, 256, 24.1],
  [84.6, 313.1, 20.9],
  [141.7, 141.7, 27.4],
  [141.7, 198.9, 26.4],
  [141.7, 256, 24.3],
  [141.7, 313.1, 21.4],
  [141.7, 370.3, 17.1],
  [198.9, 84.6, 26.5],
  [198.9, 141.7, 26.6],
  [198.9, 198.9, 25.3],
  [198.9, 256, 23.2],
  [198.9, 313.1, 20.2],
  [198.9, 370.3, 16.1],
  [198.9, 427.4, 11.5],
  [256, 84.6, 25],
  [256, 141.7, 24.9],
  [256, 198.9, 23.5],
  [256, 256, 21.2],
  [256, 313.1, 18.2],
  [256, 370.3, 13.9],
  [256, 427.4, 11.5],
  [313.1, 84.6, 22],
  [313.1, 141.7, 22.2],
  [313.1, 198.9, 20.8],
  [313.1, 256, 18.5],
  [313.1, 313.1, 15.2],
  [313.1, 427.4, 11.5],
  [370.3, 141.7, 18.3],
  [370.3, 198.9, 17.1],
  [370.3, 256, 14.6],
  [427.4, 198.9, 11.5],
  [427.4, 256, 11.5],
]
const PONTO_DE_DESTAQUE = [380, 356, 26.1] as const
const AZUL_DA_MARCA = '#2a78d6'

type Variante = 'auto' | 'light' | 'dark'

/* `auto` segue o tema; `light`/`dark` fixam a cor para fundo que não muda. */
const COR: Record<Variante, string> = {
  auto: 'text-foreground',
  light: 'text-[#1d2a3d]',
  dark: 'text-[#eef1f5]',
}

interface MarcaProps {
  variant?: Variante
  className?: string
  /** Com `<title>` e sem `aria-hidden` — para quem lê a marca sozinha. */
  titled?: boolean
}

export function LogoMark({ variant = 'auto', className, titled = false }: MarcaProps) {
  return (
    <svg
      viewBox="50 50 396 396"
      className={cn('size-8 shrink-0', COR[variant], className)}
      role={titled ? 'img' : undefined}
      aria-hidden={titled ? undefined : true}
      focusable="false"
    >
      {titled ? <title>HPVISION</title> : null}
      <g fill="currentColor">
        {PONTOS.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
      <circle
        cx={PONTO_DE_DESTAQUE[0]}
        cy={PONTO_DE_DESTAQUE[1]}
        r={PONTO_DE_DESTAQUE[2]}
        fill={AZUL_DA_MARCA}
      />
    </svg>
  )
}
