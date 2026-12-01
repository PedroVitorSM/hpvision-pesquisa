import { useId, type CSSProperties } from 'react'

import { seriesToken } from '@/constants/chartColors'
import { formatInteger, formatPercent } from '@/utils/format'
import { cn } from '@/utils/cn'

/** Quantas figuras a fileira tem — cada uma vale 5% do total. */
const FIGURAS = 20
const MASCULINO = 'var(--hpv-series-1)'
const FEMININO = 'var(--hpv-series-5)'

function Pessoa({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 12 28"
      aria-hidden="true"
      className={className}
      style={style}
      focusable="false"
    >
      <circle cx="6" cy="4" r="3.6" />
      <path d="M6 8.6c-2.9 0-4.6 1.8-4.6 4.3v5.2c0 .8.6 1.4 1.4 1.4h.5v6.9c0 .9.7 1.6 1.6 1.6s1.6-.7 1.6-1.6v-4.2h.2v4.2c0 .9.7 1.6 1.6 1.6s1.6-.7 1.6-1.6v-6.9h.5c.8 0 1.4-.6 1.4-1.4v-5.2c0-2.5-1.7-4.3-4.6-4.3z" />
    </svg>
  )
}

interface Fatia {
  label: string
  value: number | null
}

/** Cores fixas por sexo, para a mesma pessoa ter a mesma cor em toda tela — `p`. */
export function coresPorSexo(dados: readonly Fatia[]): string[] {
  return dados.map(({ label }) => {
    const rotulo = label.trim().toLowerCase()
    return rotulo.startsWith('masc')
      ? MASCULINO
      : rotulo.startsWith('fem')
        ? FEMININO
        : seriesToken(2)
  })
}

interface PictogramaProps {
  dados: readonly Fatia[]
  className?: string
  unidade?: string
  cores?: string[]
}

/**
 * Distribuição em 20 figuras de gente — `m` de `Pictograma-C-yt9Hwp.js`.
 *
 * As frações viram figuras pelo método do maior resto: arredonda para baixo e
 * dá as que sobram a quem perdeu mais no arredondamento, para a fileira
 * somar sempre 20.
 */
export function Pictograma({ dados, className, unidade = 'pessoas', cores }: PictogramaProps) {
  const cor = (indice: number) => cores?.[indice] ?? seriesToken(indice)
  const id = useId()
  const validos = dados.filter(
    (fatia): fatia is { label: string; value: number } =>
      typeof fatia.value === 'number' && fatia.value > 0,
  )
  const total = validos.reduce((soma, fatia) => soma + fatia.value, 0)

  if (total === 0)
    return (
      <p className="text-body-sm text-foreground-secondary">
        Dados insuficientes para a distribuição.
      </p>
    )

  const exatos = validos.map((fatia) => (fatia.value / total) * FIGURAS)
  const inteiros = exatos.map(Math.floor)
  const sobra = FIGURAS - inteiros.reduce((soma, n) => soma + n, 0)
  const restos = exatos
    .map((valor, indice) => ({ indice, resto: valor - Math.floor(valor) }))
    .sort((a, b) => b.resto - a.resto)
  for (let i = 0; i < sobra; i++) {
    const alvo = restos[i % restos.length]
    if (alvo) inteiros[alvo.indice] = (inteiros[alvo.indice] ?? 0) + 1
  }

  const figuras = validos.flatMap((_, indice) =>
    Array.from({ length: inteiros[indice] ?? 0 }, (_, n) => ({
      chave: `${indice}-${n}`,
      cor: cor(indice),
    })),
  )
  const descricao = validos
    .map(
      (fatia) =>
        `${fatia.label}: ${formatInteger(fatia.value)} ${unidade} (${formatPercent((fatia.value / total) * 100)})`,
    )
    .join('; ')

  return (
    <figure className={cn('space-y-4', className)}>
      <div
        role="img"
        aria-label={`Distribuição por ${unidade}. ${descricao}`}
        className="flex w-full items-end justify-between gap-x-1 text-[clamp(2.25rem,6vw,4rem)] leading-none"
      >
        {figuras.map((figura) => (
          <Pessoa
            key={`${id}-${figura.chave}`}
            className="h-[1em] w-auto shrink-0"
            style={{ fill: figura.cor }}
          />
        ))}
      </div>
      <figcaption
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${Math.min(validos.length, 4)}, minmax(0, 1fr))` }}
      >
        {validos.map((fatia, indice) => (
          <div key={fatia.label} className="bg-surface-alt rounded-xl px-4 py-3">
            <span className="text-foreground-secondary flex items-center gap-2 text-sm">
              <span
                aria-hidden="true"
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ background: cor(indice) }}
              />
              {fatia.label}
            </span>
            <span className="text-foreground block text-2xl font-bold tabular-nums">
              {formatPercent((fatia.value / total) * 100)}
            </span>
            <span className="text-foreground-muted block text-xs tabular-nums">
              {formatInteger(fatia.value)} {unidade}
            </span>
          </div>
        ))}
      </figcaption>
    </figure>
  )
}
