/**
 * Tipos de domínio do HPVISION.
 *
 * Convenção que atravessa o arquivo inteiro: toda medida que pode não existir é
 * `number | null`. `0` significa zero de verdade — nunca "não sei" (item 97).
 */

export type Trend = 'up' | 'down' | 'stable'

export type RiskLevel = 'baixo' | 'moderado' | 'elevado' | 'critico'

/** Faixas da legenda do mapa (item 21). `sem-dados` é uma faixa própria. */
export type ScaleBand = 'muito-baixo' | 'baixo' | 'moderado' | 'elevado' | 'muito-elevado'

export type Sex = 'feminino' | 'masculino' | 'todos'

export type Dose = 'primeira' | 'segunda' | 'esquema-completo' | 'todas'

export type AgeGroup = '9-14' | '15-19' | '20-45' | 'todas'

export interface UF {
  code: string
  name: string
  region: string
}

export interface MunicipalitySummary {
  /** Código IBGE — chave de junção com o GeoJSON. */
  id: string
  name: string
  uf: string
  ufName: string
  region: string
  /** Cobertura observada, em pontos percentuais. */
  coverage: number | null
  /** Cobertura estimada pelo modelo para o horizonte selecionado. */
  prediction: number | null
  trend: Trend | null
  risk: RiskLevel | null
  targetPopulation: number | null
  updatedAt: string | null
}

export interface MunicipalityDetail extends MunicipalitySummary {
  coverageHistory: CoveragePoint[]
  predictionSeries: CoveragePoint[]
  regionalComparison: RegionalComparison[]
  demographics: Demographics | null
  riskFactors: RiskFactor[]
  campaigns: Campaign[]
  /** Procedência declarada pelo recorte, com as ressalvas dele. */
  source: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  period: string
}

export interface CoveragePoint {
  /** Ano de referência. */
  year: number
  value: number | null
  /** `true` quando o ponto vem do modelo e não da observação (itens 37, 98). */
  predicted: boolean
}

export interface RegionalComparison {
  scope: 'municipio' | 'estado' | 'regiao' | 'brasil'
  label: string
  coverage: number | null
}

export interface Demographics {
  population: number | null
  byAgeGroup: { label: string; value: number | null }[]
  bySex: { label: string; value: number | null }[]
  schooling: { label: string; value: number | null }[]
  socioeconomic: { label: string; value: number | null; unit: string }[]
}

export interface RiskFactor {
  label: string
  description: string
  /** Sentido da contribuição do indicador para a classificação. */
  direction: 'aumenta' | 'reduz' | 'neutro'
}

/** Um mês da série fina do microdado. */
export interface MonthlyDoses {
  /** 1 a 12. */
  month: number
  doses: number
  /** Pessoas distintas — menor que `doses` quando alguém tomou mais de uma. */
  people: number
}

export interface RiskDistribution {
  level: RiskLevel
  municipalities: number
}

export type AlertSeverity = 'informativo' | 'atencao' | 'elevado' | 'critico'

export interface Alert {
  id: string
  title: string
  description: string
  severity: AlertSeverity
  municipalityId: string | null
  municipalityLabel: string | null
  createdAt: string
  read: boolean
  resolved: boolean
  /** Base de onde veio o dado (ex.: SI-PNI, RNDS). Opcional: alerta antigo não tem. */
  source?: string | null
  /** Indicador acompanhado (ex.: cobertura D1, abandono D1→D2). */
  indicator?: string | null
  /** Valor do indicador como a fonte o declara (ex.: "41,2%"). */
  value?: string | null
  /** Data de referência do dado, que não é a data em que o alerta foi aberto. */
  referenceDate?: string | null
}

export interface Campaign {
  id: string
  title: string
  municipalityId: string
  municipalityLabel: string
  startsAt: string
  endsAt: string
  location: string
  status: 'planejada' | 'em-andamento' | 'encerrada'
}

export interface DashboardSummary {
  coverage: number | null
  coverageDelta: number | null
  target: number | null
  analysedMunicipalities: number | null
  belowReference: number | null
  highRisk: number | null
  predictedCoverage: number | null
  predictedCoverageDelta: number | null
  coverageSeries: CoveragePoint[]
  /**
   * Doses por mês, quando o filtro é UM ano de 2023 em diante.
   *
   * `null` quando não se aplica — período de vários anos, ou ano anterior a
   * 2023, quando a fonte é o agregado do TabNet e não existe data de aplicação.
   * Ausência declarada, e não lista vazia: a tela mantém a série anual.
   *
   * São DOSES, não cobertura. Não existe população por mês, e reparti-la seria
   * inventar denominador.
   */
  monthlyDoses: MonthlyDoses[] | null
  /* --- as medidas do microdado, de 2023 em diante -------------------------- */
  /**
   * Quem completou o esquema, sobre quem iniciou.
   *
   * `null` fora da janela do microdado — antes de 2023 a fonte é o agregado do
   * TabNet, que não distingue as doses de uma pessoa.
   */
  completeSchedule?: number | null
  peopleStarted?: number | null
  peopleCompleted?: number | null
  /** Doses contadas no ano. Contagem, não estimativa. */
  dosesInYear?: number | null
  /** Unidades que aplicaram HPV no ano — não é cadastro do CNES. */
  activeUnits?: number | null
  riskDistribution: RiskDistribution[] | null
  attentionRanking: MunicipalitySummary[]
  updatedAt: string
  /** Rótulo da origem exibido no rodapé de cada gráfico (item 71). */
  source: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  period: string
}

export interface PredictionResult {
  municipalityId: string | null
  scopeLabel: string
  current: number | null
  predicted: number | null
  delta: number | null
  horizonYears: number
  series: CoveragePoint[]
  model: ModelInfo
  /* A procedência que a API já devolve. Ver `MunicipalityListResult`. */
  source: string
  sourceUrl?: string | null
  period: string
}

export interface ModelInfo {
  name: string
  version: string
  updatedAt: string | null
  trainingPeriod: string | null
  /**
   * Métricas de desempenho. Ficam vazias enquanto a equipe científica não as
   * definir — a interface exibe "Dados insuficientes", nunca valores fictícios
   * (item 57).
   */
  metrics: { label: string; value: number | null; unit: string | null }[]
}

export interface DataSource {
  id: string
  name: string
  status: 'atualizado' | 'desatualizado' | 'indisponivel'
  updatedAt: string | null
  records: number | null
  description: string
}

/**
 * A cadeia de custódia da base, como o próprio banco a registra.
 *
 * `null` quando a instalação não declara origem — que é diferente de origem
 * desconhecida, e muito diferente de não perguntar.
 */
export interface ProcedenciaDaBase {
  /** ISO 8601. Quando o ETL escreveu este registro. */
  generatedAt: string
  /** O rótulo cru do ETL. Ex.: `SNAPSHOT_EXISTENTE`. */
  origin: string
  /**
   * Derivado pela API de propósito.
   *
   * A tela nunca compara a string `origin`: se o ETL passasse a escrever outro
   * rótulo, uma comparação na interface daria "verificado" em silêncio.
   */
  isPrimaryDownload: boolean
  /** Último ano coberto pelo insumo. */
  finalYear: number
  /** A ressalva em português, para quem não conhece o ETL. */
  note: string
}

/** Margem de erro publicada pela API, com o motivo quando não existe. */
export interface MargemDeErro {
  /** Em pontos percentuais. `null` enquanto não houver medição municipal. */
  municipal_pp: number | null
  motivo: string
}

export interface MapFeatureValue {
  municipalityId: string
  name: string
  uf: string
  value: number | null
  risk: RiskLevel | null
  trend: Trend | null
  coverage: number | null
  prediction: number | null
  /** Denominador do município — o peso com que ele entra na média do estado. */
  targetPopulation: number | null
  /** Centro do município (do maior polígono da malha), para o mapa de calor. */
  lat?: number | null
  lng?: number | null
}

export type MapIndicator =
  | 'lacuna'
  | 'lacuna-por-mil'
  | 'cobertura-atual'
  | 'cobertura-prevista'
  | 'risco'
  | 'variacao'
  | 'populacao-alvo'

export interface Notification {
  id: string
  title: string
  context: string
  createdAt: string
  read: boolean
  href: string
}

/* ----------------------------------------------------- módulos adicionais */

/** Coorte de nascimento acompanhada pelo calendário de HPV (9 a 14 anos). */
export interface Cohort {
  birthYear: number
  ageLabel: string
  targetPopulation: number
  firstDose: number | null
  secondDose: number | null
  /** Esquema completo (dose única, ou 1ª e 2ª): só de 2023 em diante, contado por pessoa no microdado. */
  completeSchedule?: number | null
  /** Quem tem só a 1ª dose, em % da população da coorte (2023 em diante). */
  onlyFirstDose?: number | null
  /** Pessoas com dose registrada desde 2023 (piso: não inclui quem se vacinou antes). */
  startedCount?: number
  /** Elegível enquanto a coorte ainda está dentro da faixa do calendário. */
  status: 'em-vacinacao' | 'encerrada'
  /**
   * A cobertura desta coorte passa de 100% E o número não é confiável NESTE grão.
   *
   * Acima de 100% por FAIXA é achado real — registro em não morador ou
   * denominador subestimado, e é a tese do produto. Por COORTE, na série de
   * 2014–2022, é quase sempre artefato: a dose municipal é repartida entre as
   * idades pela proporção do ESTADO, e aplicada a cinco meninas isso produz
   * 852%.
   *
   * O gradiente medido não deixa dúvida — pior valor por porte: MUITO_PEQUENO
   * 852%, PEQUENO 492%, MEDIO 443%, GRANDE 213%, MUITO_GRANDE 191%. Quanto
   * menor o município, pior o absurdo: assinatura de imputação, não de
   * comportamento de registro.
   *
   * Com esta marca, a tela mostra "acima de 100%" e a causa, em vez de um
   * percentual preciso que o dado não sustenta. O VALOR continua na resposta e
   * no CSV — o que muda é a apresentação.
   */
  imputacaoInstavel?: boolean
}

export interface CohortOverview {
  updatedAt: string
  referenceCoverage: number
  cohorts: Cohort[]
  /** Procedência declarada pelo recorte, com as ressalvas dele. */
  source: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  period: string
}

/** Abandono entre a primeira e a segunda dose, por recorte. */
export interface DropoutRow {
  id: string
  label: string
  firstDose: number | null
  secondDose: number | null
  /** Diferença em pontos percentuais. `null` quando falta alguma das doses. */
  dropout: number | null
  /** Esquema completo, em % da população-alvo (microdado por pessoa). */
  completeSchedule?: number | null
  /** Quem só tomou a 1ª dose, em % da população-alvo — o número bruto no lugar do "abandono". */
  onlyFirstDose?: number | null
  pessoasQueIniciaram?: number | null
  pessoasQueCompletaram?: number | null
}

export interface DoseOverview {
  updatedAt: string
  firstDose: number | null
  secondDose: number | null
  completeSchedule: number | null
  dropout: number | null
  /** Pessoas que só tomaram a 1ª dose e não completaram o esquema (contagem). */
  apenasPrimeiraDose?: number | null
  byAgeGroup: DropoutRow[]
  worstMunicipalities: DropoutRow[]
  /** Procedência declarada pelo recorte, com as ressalvas dele. */
  source: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  period: string
}

/**
 * Ponto de vacinação da rede, como o microdado da RNDS o descreve.
 *
 * `id` é o CNES. Os tipos saíram da fonte, não de uma lista imaginada: são
 * sete famílias que cobrem os 27 tipos que o CNES publica. `escola` foi
 * REMOVIDA — não existe "posto escolar" no cadastro, e campanha em escola
 * aparece na estratégia da dose, não no tipo do estabelecimento. Manter a
 * categoria era prometer um recorte que a fonte não sabe fazer.
 */
export interface HealthUnit {
  id: string
  name: string
  /** Razão social, endereço e telefone do cadastro do CNES (quando conhecidos). */
  legalName?: string | null
  address?: string | null
  phone?: string | null
  municipalityId: string
  municipalityLabel: string
  kind: 'ubs' | 'posto' | 'clinica' | 'hospital' | 'imunizacao' | 'movel' | 'apoio' | 'outro'
  /** O tipo em texto, como veio do CNES — é por ele que se confere a tradução. */
  kindLabel: string
  /** Administração pública, entidade empresarial, sem fins lucrativos… */
  nature: string
  dosesInPeriod: number
  /** Doses e pessoas são medidas diferentes: mil doses podem ser seiscentas pessoas. */
  peopleInPeriod: number
  /**
   * O último ANO com registro, e não uma data.
   *
   * O agregado é anual, então dia e mês não existem nesta medida. Devolver
   * `2026-01-01` seria inventar um dia que a fonte não afirma.
   */
  lastYear: number | null
  status: 'ativa' | 'sem-registro' | 'inativa'
}

export interface HealthUnitOverview {
  updatedAt: string
  /**
   * Procedência declarada pela fonte.
   *
   * Quando o recorte não tem fonte levantada, a API diz isso AQUI em vez de
   * devolver lista vazia em silêncio. É esse texto que o estado vazio da tela
   * precisa mostrar — a alternativa é culpar o filtro por uma ausência que
   * filtro nenhum resolve.
   */
  source?: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  active: number
  withoutRecords: number
  dosesInPeriod: number
  units: HealthUnit[]
  /* A procedência que a API já devolve. Ver `MunicipalityListResult`. */
  period: string
}

/** Cenário de projeção — sempre previsão, nunca observado. */
export interface ScenarioPoint {
  year: number
  base: number
  moderado: number
  intensivo: number
}

export interface ScenarioOverview {
  updatedAt: string
  /** Último ano com dado observado, ponto de partida das três curvas. */
  baselineYear: number
  baselineCoverage: number
  referenceCoverage: number
  series: ScenarioPoint[]
  assumptions: { id: string; label: string; description: string }[]
  /** Procedência declarada pelo recorte, com as ressalvas dele. */
  source: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  period: string
}

/** Registro atípico detectado na base. */
export interface Anomaly {
  id: string
  municipalityId: string
  municipalityLabel: string
  /*
   * Os quatro primeiros são os tipos que a base detecta hoje. `duplicidade` e
   * `dose-fora-de-faixa` ficam no contrato porque o microdado tem os campos
   * para achá-los — identificador de pessoa e idade na dose — e a detecção é
   * trabalho pendente, não impossibilidade.
   */
  kind:
    | 'entrada-de-fora'
    | 'denominador-suspeito'
    | 'queda-abrupta'
    | 'fonte-incompleta'
    | 'duplicidade'
    | 'dose-fora-de-faixa'
    | 'sem-envio'
  severity: 'informativo' | 'atencao' | 'elevado' | 'critico'
  detectedAt: string
  description: string
  status: 'aberta' | 'em-analise' | 'resolvida'
}

export interface AnomalyOverview {
  updatedAt: string
  /**
   * Procedência declarada pela fonte.
   *
   * Quando o recorte não tem fonte levantada, a API diz isso AQUI em vez de
   * devolver lista vazia em silêncio. É esse texto que o estado vazio da tela
   * precisa mostrar — a alternativa é culpar o filtro por uma ausência que
   * filtro nenhum resolve.
   */
  source?: string
  /** Endereço público da origem, quando existe — o rodapé vira link. */
  sourceUrl?: string | null
  open: number
  critical: number
  resolvedThisMonth: number
  anomalies: Anomaly[]
  /* A janela que o recorte cobre. A API já a devolve. */
  period: string
}

/**
 * Confiança do número de lacuna. A ordem é de mais para menos afirmável.
 *
 * `indeterminada` não é "erro" nem "sem dado": é a resposta. Significa que o
 * município registra dose de não residente E tem cobertura acima de 100%, e
 * essas duas causas empurram para lados opostos. Escolher uma delas e mostrar
 * um número seria apresentar hipótese como fato.
 */
export type GapConfidence = 'ALTA' | 'MEDIA' | 'BAIXA' | 'INDETERMINADA'

/** Quantas pessoas faltam vacinar num município. */
export interface VaccinationGap {
  municipalityId: string
  name: string
  uf: string
  popAlvo: number
  vacinados: number
  /** `null` quando a confiança é `INDETERMINADA` — nunca 0 por conveniência. */
  faltam: number | null
  faltamMin: number
  faltamMax: number
  /** Doses atribuídas a registro em não residente. Não abate `faltam`. */
  excessoRegistro: number
  confiabilidade: GapConfidence
}

export interface VaccinationGapSummary {
  faltam: number
  faltamMin: number
  faltamMax: number
  /** Municípios indeterminados NÃO entram no total — nem como zero. */
  municipiosComNumero: number
  municipiosIndeterminados: number
  anoReferencia: number
  faixa: '9_14' | '15_19'
  unidade: 'pessoas'
  /**
   * Preenchido só quando o ano de referência ainda está em curso.
   *
   * Sem isto, 2026 aparece com cobertura menor que 2025 e lê como piora —
   * quando o que falta são os meses que ainda não foram publicados, não as
   * doses.
   */
  anoIncompleto: { meses: number; aviso: string } | null
}

/** O alcance do ano que o mapa está pintando, como `/api/mapa` devolve. */
export interface AlcanceDoMapa {
  ano: number
  ufs: number
  municipios: number
  nacional: boolean
  siglas: string[]
  anosNacionais: number[]
  ultimoAnoDoIndicador: number
}
