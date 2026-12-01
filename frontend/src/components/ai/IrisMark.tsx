import { cn } from '@/utils/cn'

/**
 * Marca da Nira: a mesma linguagem de anéis de pontos que a assistente sempre teve, agora com um
 * núcleo verde-água com o coração e a linha de pulso do app Nira. Os anéis giram devagar em sentidos
 * opostos e o núcleo respira; tudo só com `transform`, para custar pouco. O nome do componente ficou
 * por história (era a Íris): quem importa não muda.
 */
const CENTRO = 120
const VERDE_DA_NIRA = '#0e7268'

const ANEIS = [
  { raio: 76, pontos: 9, tamanho: 7.5, giro: 0, duracao: '34s', direcao: 'normal' },
  { raio: 102, pontos: 13, tamanho: 7, giro: 15, duracao: '46s', direcao: 'reverse' },
  { raio: 126, pontos: 17, tamanho: 6.5, giro: 6, duracao: '58s', direcao: 'normal' },
  { raio: 148, pontos: 21, tamanho: 6, giro: 9, duracao: '70s', direcao: 'reverse' },
] as const

const ANEIS_PROCESSADOS = ANEIS.map((anel) => ({
  ...anel,
  pontos: Array.from({ length: anel.pontos }, (_, i) => {
    const angulo = ((i * 360) / anel.pontos + anel.giro) * (Math.PI / 180)
    return {
      x: CENTRO + anel.raio * Math.cos(angulo),
      y: CENTRO + anel.raio * Math.sin(angulo),
      r: anel.tamanho,
      chave: `${anel.raio}-${i}`,
    }
  }),
}))

export interface IrisMarkProps {
  className?: string
  /** Com `<title>` e sem `aria-hidden`, para quem lê a marca sozinha. */
  titled?: boolean
  /** Anéis girando e núcleo respirando (padrão: true). Marcas pequenas (ícones de botão) passam `false`: são dezenas por tela. */
  animated?: boolean
}

export function IrisMark({ className, titled = false, animated = true }: IrisMarkProps) {
  return (
    <svg
      viewBox="-36 -36 312 312"
      className={cn('text-foreground size-8 shrink-0 select-none', className)}
      role={titled ? 'img' : undefined}
      aria-hidden={titled ? undefined : true}
      focusable="false"
    >
      {titled ? <title>Nira</title> : null}
      <style>{`
        @keyframes hpv-nira-gira { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
        @keyframes hpv-nira-respira {
          0%, 100% { transform: scale(1) }
          45% { transform: scale(1.07) }
          60% { transform: scale(1.02) }
        }
        @media (prefers-reduced-motion: reduce) {
          .hpv-nira-anel, .hpv-nira-nucleo { animation: none !important }
        }
      `}</style>
      <g fill="currentColor" opacity="0.8">
        {ANEIS_PROCESSADOS.map((anel) => (
          <g
            key={anel.raio}
            className={cn(animated && 'hpv-nira-anel')}
            style={
              animated
                ? {
                    transformOrigin: `${CENTRO}px ${CENTRO}px`,
                    animation: `hpv-nira-gira ${anel.duracao} linear infinite ${anel.direcao}`,
                  }
                : undefined
            }
          >
            {anel.pontos.map((p) => (
              <circle key={p.chave} cx={p.x} cy={p.y} r={p.r} />
            ))}
          </g>
        ))}
      </g>
      <g
        className={cn(animated && 'hpv-nira-nucleo')}
        style={
          animated
            ? {
                transformOrigin: `${CENTRO}px ${CENTRO}px`,
                animation: 'hpv-nira-respira 3.8s cubic-bezier(0.4, 0, 0.2, 1) infinite',
              }
            : undefined
        }
      >
        <circle cx={CENTRO} cy={CENTRO} r={56} fill={VERDE_DA_NIRA} />
        <g
          transform="translate(60 52) scale(5)"
          fill="none"
          stroke="#fffdf8"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 21s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.7-7 10-7 10Z" />
          <path d="M9.5 11.5h1.7l1 2 1.4-3 1.1 2h1.8" />
        </g>
      </g>
    </svg>
  )
}
