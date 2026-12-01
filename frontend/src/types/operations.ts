/** Tipos das telas de ciência, dados e gestão (itens 52–64). */

export interface CoverageBreakdown {
  label: string
  coverage: number | null
  target: number | null
  population: number | null
}

export interface CoverageOverview {
  coverage: number | null
  target: number | null
  firstDose: number | null
  secondDose: number | null
  targetPopulation: number | null
  yearlyChange: number | null
  byAgeGroup: CoverageBreakdown[]
  bySex: CoverageBreakdown[]
  byRegion: CoverageBreakdown[]
  history: { year: number; value: number | null; predicted: boolean }[]
  source: string
  /** Endereço público da origem, quando existe — o rodapé vira botão. */
  sourceUrl?: string | null
  period: string
}

export interface DataQuality {
  total: number
  valid: number
  missing: number
  duplicated: number
  inconsistent: number
  rejected: number
  /** Evolução do percentual de registros válidos. */
  history: { period: string; validRate: number }[]
  issues: { source: string; field: string; kind: string; records: number }[]
  updatedAt: string
}

export interface Experiment {
  id: string
  model: string
  version: string
  runAt: string
  dataset: string
  status: 'concluido' | 'em-execucao' | 'falhou'
  /**
   * Métricas ficam vazias enquanto a equipe científica não as definir
   * (item 57) — a interface mostra a ausência, nunca um número inventado.
   */
  metrics: { label: string; value: number | null; unit: string | null }[]
  notes: string
}

export interface AuditEntry {
  id: string
  at: string
  userName: string
  userEmail: string
  action: string
  resource: string
  result: 'sucesso' | 'negado' | 'erro'
  ip: string
}

export interface SystemComponent {
  id: string
  name: string
  status: 'operacional' | 'atencao' | 'indisponivel'
  detail: string
  latencyMs: number | null
  checkedAt: string
}

export interface ReportDefinition {
  id: string
  name: string
  description: string
  /** Última geração registrada, quando houver. */
  lastGeneratedAt: string | null
  formats: ('pdf' | 'xlsx' | 'csv')[]
  /**
   * Ultimo ano que ESTE relatorio cobre.
   *
   * As series nao terminam juntas: cobertura por coorte para em 2022 com o
   * TabNet, e a lacuna vai a 2026 com o microdado. Sem este teto por relatorio,
   * a tela ofereceria um ano que aquele recorte nao tem e o arquivo sairia
   * vazio — que e falhar sem dizer por que.
   */
  anoMaximo: number
}

/** Retrato real da base servida (contagens do snapshot), devolvido por /admin/sistema. */
export interface BaseResumo {
  municipios: number
  municipiosComDoses: number
  registrosDeDoses: number
  dosesAplicadas: number
  registrosDeCobertura: number
  anoInicial: number | null
  anoFinal: number | null
  tamanhoBytes: number
  atualizadoEm: string
}
