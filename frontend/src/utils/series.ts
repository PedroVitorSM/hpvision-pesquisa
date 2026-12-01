import type { CoveragePoint } from '@/types/domain'

interface SplitPoint {
  year: number
  /** Valor observado. `null` nos anos em que só existe estimativa. */
  observado: number | null
  /** Valor estimado. `null` nos anos observados, exceto no ponto de junção. */
  previsto: number | null
}

/**
 * Separa uma série em duas — observado e previsto — para que sejam desenhadas
 * com traços diferentes e nunca se confundam (itens 14, 37, 98).
 *
 * O último ponto observado também recebe valor em `previsto`: é a ponte que
 * liga as duas linhas sem sugerir que aquele ano foi estimado. Ele continua
 * marcado como observado no tooltip.
 */
export function splitObservedPredicted(points: CoveragePoint[]): SplitPoint[] {
  const result: SplitPoint[] = points.map((point) => ({
    year: point.year,
    observado: point.predicted ? null : point.value,
    previsto: point.predicted ? point.value : null,
  }))

  const lastObservedIndex = result.reduce(
    (last, point, index) => (point.observado !== null ? index : last),
    -1,
  )
  const bridge = result[lastObservedIndex]
  const next = result[lastObservedIndex + 1]

  if (bridge && next && next.previsto !== null) {
    bridge.previsto = bridge.observado
  }

  return result
}

/** Domínio do eixo Y com folga, sem forçar zero — cobertura raramente parte de 0. */
export function coverageDomain(values: (number | null)[]): [number, number] {
  const present = values.filter((value): value is number => value !== null)
  if (present.length === 0) return [0, 100]

  const min = Math.min(...present)
  const max = Math.max(...present)
  const lower = Math.max(0, Math.floor((min - 8) / 10) * 10)
  const upper = Math.min(100, Math.ceil((max + 8) / 10) * 10)
  return [lower, upper]
}
