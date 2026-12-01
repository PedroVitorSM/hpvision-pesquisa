import type { AlertSeverity, RiskLevel, ScaleBand, Trend } from '@/types/domain'

/**
 * Escalas ordenadas do sistema.
 *
 * Toda escala carrega ícone + rótulo além da cor — nenhuma informação depende
 * exclusivamente de cor (itens 21, 50, 81).
 *
 * ⚠️ Os *critérios* que classificam um município em cada nível de risco ainda
 * não foram definidos pela equipe científica. Enquanto isso, a interface exibe
 * a distribuição apenas quando o serviço a devolve, e mostra estado vazio
 * explicando a ausência — nunca uma classificação inventada (itens 15, 57).
 */

export const RISK_ORDER: RiskLevel[] = ['baixo', 'moderado', 'elevado', 'critico']

interface RiskMeta {
  label: string
  /** Token de tinta para badge (fundo + texto validados ≥ 4.5:1). */
  tint: 'good' | 'warning' | 'serious' | 'critical'
  /** Token de cor de marca, para gráficos e mapa. */
  mark: string
  description: string
}

export const RISK_META: Record<RiskLevel, RiskMeta> = {
  baixo: {
    label: 'Baixo',
    tint: 'good',
    mark: 'var(--hpv-status-good)',
    description: 'Território sem sinais de deterioração da cobertura no período analisado.',
  },
  moderado: {
    label: 'Moderado',
    tint: 'warning',
    mark: 'var(--hpv-status-warning)',
    description: 'Território com indicadores que merecem acompanhamento.',
  },
  elevado: {
    label: 'Elevado',
    tint: 'serious',
    mark: 'var(--hpv-status-serious)',
    description: 'Território com cobertura e tendência que exigem atenção.',
  },
  critico: {
    label: 'Crítico',
    tint: 'critical',
    mark: 'var(--hpv-status-critical)',
    description: 'Território com a combinação mais desfavorável de indicadores.',
  },
}

export const SEVERITY_ORDER: AlertSeverity[] = ['informativo', 'atencao', 'elevado', 'critico']

export const SEVERITY_META: Record<
  AlertSeverity,
  { label: string; tint: 'info' | 'warning' | 'serious' | 'critical' }
> = {
  informativo: { label: 'Informativo', tint: 'info' },
  atencao: { label: 'Atenção', tint: 'warning' },
  elevado: { label: 'Elevado', tint: 'serious' },
  critico: { label: 'Crítico', tint: 'critical' },
}

export const TREND_META: Record<Trend, { label: string; description: string }> = {
  up: { label: 'Em alta', description: 'Cobertura em crescimento no período analisado.' },
  down: { label: 'Em queda', description: 'Cobertura em redução no período analisado.' },
  stable: { label: 'Estável', description: 'Cobertura sem variação relevante no período.' },
}

/** Faixas da legenda do mapa (item 21), da menor para a maior. */
export const SCALE_BANDS: { band: ScaleBand; label: string; token: string }[] = [
  { band: 'muito-baixo', label: 'Muito baixo', token: 'var(--hpv-scale-1)' },
  { band: 'baixo', label: 'Baixo', token: 'var(--hpv-scale-2)' },
  { band: 'moderado', label: 'Moderado', token: 'var(--hpv-scale-3)' },
  { band: 'elevado', label: 'Elevado', token: 'var(--hpv-scale-4)' },
  { band: 'muito-elevado', label: 'Muito elevado', token: 'var(--hpv-scale-5)' },
]

export const NO_DATA_TOKEN = 'var(--hpv-scale-none)'

/**
 * Converte um valor numérico na faixa correspondente, dados os limites.
 * Retorna `null` quando não há valor — o mapa então pinta "Sem dados", que é
 * uma categoria própria da legenda e não a faixa mais baixa.
 */
export function bandForValue(value: number | null, thresholds: number[]): ScaleBand | null {
  if (value === null || Number.isNaN(value)) return null
  let index = 0
  for (const threshold of thresholds) {
    if (value >= threshold) index += 1
  }
  return SCALE_BANDS[Math.min(index, SCALE_BANDS.length - 1)]?.band ?? null
}

export function tokenForBand(band: ScaleBand | null): string {
  if (band === null) return NO_DATA_TOKEN
  return SCALE_BANDS.find((entry) => entry.band === band)?.token ?? NO_DATA_TOKEN
}
