/**
 * Formatação pt-BR.
 *
 * Regra do item 97: ausência de dado NUNCA vira `0`. Todas as funções aqui
 * aceitam `null | undefined` e devolvem o texto de ausência, para que a decisão
 * seja tomada num lugar só e não espalhada pelos componentes.
 */

export const NO_DATA = 'Dados insuficientes'
export const NO_DATA_SHORT = '—'

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

const compactFormatter = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const dayMonthFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })

type Maybe = number | null | undefined

function isMissing(value: Maybe): value is null | undefined {
  return value === null || value === undefined || Number.isNaN(value)
}

/** `72.4` → `"72,4%"`. Ausente → `Dados insuficientes`. */
export function formatPercent(value: Maybe, fallback: string = NO_DATA): string {
  if (isMissing(value)) return fallback
  return `${percentFormatter.format(value)}%`
}

/** `2381493` → `"2.381.493"`. */
export function formatInteger(value: Maybe, fallback: string = NO_DATA): string {
  if (isMissing(value)) return fallback
  return integerFormatter.format(value)
}

/** `2381493` → `"2,4 mi"`. Para eixos e cards estreitos. */
export function formatCompact(value: Maybe, fallback: string = NO_DATA_SHORT): string {
  if (isMissing(value)) return fallback
  return compactFormatter.format(value)
}

/**
 * Variação em pontos percentuais, sempre com sinal explícito (item 13).
 * `2.8` → `"+2,8 p.p."` · `-1.5` → `"−1,5 p.p."`
 */
export function formatPercentagePoints(value: Maybe, fallback: string = NO_DATA_SHORT): string {
  if (isMissing(value)) return fallback
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${percentFormatter.format(Math.abs(value))} p.p.`
}

export function formatDate(value: string | Date | null | undefined, fallback = NO_DATA_SHORT) {
  if (!value) return fallback
  /* "2026-08-13" sozinho é lido como meia-noite UTC: em Brasília virava 12/08. Data pura é data local. */
  const soData = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  const date =
    value instanceof Date
      ? value
      : soData
        ? new Date(Number(soData[1]), Number(soData[2]) - 1, Number(soData[3]))
        : new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  return dateFormatter.format(date)
}

export function formatDateTime(value: string | Date | null | undefined, fallback = NO_DATA_SHORT) {
  if (!value) return fallback
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  return dateTimeFormatter.format(date)
}

/** Intervalo de campanha: `"18 ago — 30 ago"` (item 51). */
export function formatDateRange(start: string, end: string): string {
  const from = new Date(start)
  const to = new Date(end)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return NO_DATA_SHORT
  const strip = (s: string) => s.replace('.', '')
  return `${strip(dayMonthFormatter.format(from))} — ${strip(dayMonthFormatter.format(to))}`
}

/** `"Há 3 horas"` (itens 49, 65). */
export function formatRelativeTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return NO_DATA_SHORT

  const diffMs = Date.now() - date.getTime()
  const minutes = Math.round(diffMs / 60_000)

  if (minutes < 1) return 'Agora'
  if (minutes < 60) return `Há ${minutes} min`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Há ${hours} ${hours === 1 ? 'hora' : 'horas'}`

  const days = Math.round(hours / 24)
  if (days < 30) return `Há ${days} ${days === 1 ? 'dia' : 'dias'}`

  return formatDate(date)
}
