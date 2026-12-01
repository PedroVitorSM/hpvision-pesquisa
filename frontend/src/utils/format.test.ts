import { describe, expect, it } from 'vitest'

import {
  NO_DATA,
  formatDate,
  formatInteger,
  formatPercent,
  formatPercentagePoints,
} from '@/utils/format'
import { coverageDomain, splitObservedPredicted } from '@/utils/series'

describe('formatação', () => {
  it('nunca transforma ausência de dado em zero', () => {
    expect(formatPercent(null)).toBe(NO_DATA)
    expect(formatInteger(undefined)).toBe(NO_DATA)
    expect(formatPercent(0)).toBe('0,0%')
    expect(formatInteger(0)).toBe('0')
  })

  it('usa a convenção numérica pt-BR', () => {
    expect(formatPercent(72.43)).toBe('72,4%')
    expect(formatInteger(2381493)).toBe('2.381.493')
  })

  it('escreve a variação com sinal', () => {
    expect(formatPercentagePoints(2.8)).toBe('+2,8 p.p.')
    expect(formatPercentagePoints(-1.5)).toBe('−1,5 p.p.')
    expect(formatPercentagePoints(0)).toBe('0,0 p.p.')
  })
})

describe('séries', () => {
  const points = [
    { year: 2024, value: 70, predicted: false },
    { year: 2025, value: 74, predicted: false },
    { year: 2026, value: 76, predicted: true },
  ]

  it('separa observado de previsto', () => {
    const split = splitObservedPredicted(points)

    expect(split[0]).toMatchObject({ year: 2024, observado: 70, previsto: null })
    expect(split[2]).toMatchObject({ year: 2026, observado: null, previsto: 76 })
  })

  it('liga as duas linhas pelo último ponto observado, sem marcá-lo como previsto', () => {
    const split = splitObservedPredicted(points)

    // O ano de junção existe nas duas séries para que o traço não fique partido,
    // mas continua sendo um valor observado.
    expect(split[1]).toMatchObject({ year: 2025, observado: 74, previsto: 74 })
  })

  it('não cria ponte quando não há previsão', () => {
    const split = splitObservedPredicted(points.slice(0, 2))

    expect(split[1]?.previsto).toBeNull()
  })

  it('calcula o domínio do eixo ignorando ausências', () => {
    expect(coverageDomain([70, null, 74])).toEqual([60, 90])
    expect(coverageDomain([null, null])).toEqual([0, 100])
  })
})

describe('formatDate com data pura', () => {
  it('"2026-08-13" continua 13/08 em qualquer fuso (não vira o dia anterior)', () => {
    expect(formatDate('2026-08-13')).toContain('13')
  })
})
