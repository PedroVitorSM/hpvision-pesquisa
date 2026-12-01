/**
 * Cores de gráfico.
 *
 * Os valores ficam em `styles/tokens.css`; aqui só existem as referências, para
 * que um gráfico nunca escreva hex e para que a troca de tema aconteça sozinha
 * (o SVG resolve `var()` em `stroke`/`fill`).
 *
 * Regras que valem para todo gráfico do sistema:
 *  - a ordem dos slots é fixa e nunca é ciclada; uma 9ª série vira "Outros",
 *    facetas ou outra forma — nunca uma cor gerada;
 *  - a cor acompanha a entidade, nunca a posição no ranking: filtrar séries não
 *    repinta as que sobraram;
 *  - formas de todos-contra-todos (dispersão, mapa, pequenos múltiplos) usam no
 *    máximo os três primeiros slots, que são os validados nesse regime.
 */

const SERIES_TOKENS = [
  'var(--hpv-series-1)',
  'var(--hpv-series-2)',
  'var(--hpv-series-3)',
  'var(--hpv-series-4)',
  'var(--hpv-series-5)',
  'var(--hpv-series-6)',
  'var(--hpv-series-7)',
  'var(--hpv-series-8)',
] as const

/** Limite seguro para mapa, dispersão e pequenos múltiplos. */
export const ALL_PAIRS_SERIES_LIMIT = 3

export const CHART_CHROME = {
  grid: 'var(--hpv-chart-grid)',
  axis: 'var(--hpv-chart-axis)',
  surface: 'var(--hpv-chart-surface)',
  ink: 'var(--hpv-fg)',
  inkSecondary: 'var(--hpv-fg-secondary)',
  inkMuted: 'var(--hpv-fg-muted)',
} as const

/**
 * Série da entidade principal em gráficos de cobertura — o azul-marinho da
 * marca (`--hpv-destaque`; o lima da decisão 013 saiu em 2026-10-22). As
 * categóricas acima não mudaram. Observado e previsto
 * compartilham a cor porque são a MESMA entidade — o que muda é a certeza, e
 * isso é codificado pelo traço tracejado e pelo selo PREVISÃO (itens 37, 98).
 */
export const COVERAGE_TOKEN = 'var(--hpv-destaque)'

export function seriesToken(index: number): string {
  return SERIES_TOKENS[index % SERIES_TOKENS.length] ?? SERIES_TOKENS[0]
}
