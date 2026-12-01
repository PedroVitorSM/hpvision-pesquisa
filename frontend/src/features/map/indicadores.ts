import { NO_DATA_TOKEN, SCALE_BANDS, bandForValue } from '@/constants/risk'

import type { MapIndicator } from '@/types/domain'

export interface IndicadorOpcao {
  value: MapIndicator
  label: string
  unit: string
  escala: string
}

/**
 * Os indicadores da tela, nesta ordem (decisões/009). Só entram os que saem do dado observado:
 * os que dependem do modelo de previsão ficam de fora até ele existir. "Cobertura atual"
 * é SEMPRE o inicial: o estado não é lembrado entre visitas, de propósito.
 */
export const INDICADORES: readonly IndicadorOpcao[] = [
  {
    value: 'cobertura-atual',
    label: 'Cobertura atual',
    unit: '% da população-alvo',
    escala: 'faixas fixas · %',
  },
  {
    value: 'populacao-alvo',
    label: 'População-alvo',
    unit: 'pessoas',
    escala: 'quintis · pessoas',
  },
  { value: 'lacuna', label: 'Faltam vacinar', unit: 'pessoas', escala: 'quintis · pessoas' },
  {
    value: 'lacuna-por-mil',
    label: 'Faltam por mil',
    unit: 'pessoas por mil da população-alvo',
    escala: 'quintis · por mil',
  },
] as const

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const umaCasa = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

export const formatarInteiro = (valor: number) => inteiro.format(valor)
export const ehPercentual = (indicador: MapIndicator) => indicador === 'cobertura-atual'

/** O valor como a tela mostra. `null` é ausência declarada, nunca zero. */
export function formatarValor(indicador: MapIndicator) {
  return (valor: number | null | undefined) => {
    if (valor === null || valor === undefined) return 'Sem dados'
    return ehPercentual(indicador) ? `${umaCasa.format(valor)}%` : inteiro.format(valor)
  }
}

/** O corte da legenda: "85%" ou "1,3 mil". */
export function formatarCorte(indicador: MapIndicator) {
  return (valor: number) =>
    ehPercentual(indicador)
      ? `${inteiro.format(valor)}%`
      : compacto.format(valor).replace(/\s?mil/, ' mil')
}

/** "abaixo de X", "X a Y", "Y ou mais" — o intervalo de uma faixa. */
export function intervaloDaFaixa(
  indice: number,
  cortes: number[],
  fmt: (valor: number) => string,
): string {
  const de = cortes[indice - 1]
  const ate = cortes[indice]
  if (de === undefined && ate !== undefined) return `abaixo de ${fmt(ate)}`
  if (de !== undefined && ate === undefined) return `${fmt(de)} ou mais`
  if (de !== undefined && ate !== undefined) return `${fmt(de)} a ${fmt(ate)}`
  return ''
}

/** A cor de um valor na escala do mapa — a mesma que o mapa pinta. */
export function corDoValor(valor: number | null, cortes: number[]): string {
  const faixa = bandForValue(valor, cortes)
  if (faixa === null) return NO_DATA_TOKEN
  return SCALE_BANDS.find((f) => f.band === faixa)?.token ?? NO_DATA_TOKEN
}

/** Nos indicadores de cobertura, quanto MAIOR melhor; nos de lacuna, quanto MENOR melhor. */
export const MAIOR_E_MELHOR: Record<string, boolean> = {
  'cobertura-atual': true,
  lacuna: false,
  'lacuna-por-mil': false,
  'populacao-alvo': true,
}
