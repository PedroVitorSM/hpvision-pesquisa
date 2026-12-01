import { apiRequest, ApiError, confirmarQueASessaoMorreu } from '@/services/apiClient'
import { idDoDispositivo } from '@/services/dispositivo'
import { API_URL } from '@/services/environment'
import { assistantBackend } from '@/features/assistant/api/assistantBackend'
import { useAuthStore } from '@/stores/authStore'
import type { GlobalFilters } from '@/stores/filterStore'
import type { LoginFailure, PapelDoSistema, Preferencias, Role, Session, User } from '@/types/auth'
import type {
  Alert,
  Campaign,
  DashboardSummary,
  MapFeatureValue,
  AlcanceDoMapa,
  MapIndicator,
  DataSource,
  ModelInfo,
  MunicipalityDetail,
  MunicipalitySummary,
  Notification,
  PredictionResult,
  RiskDistribution,
  AnomalyOverview,
  CohortOverview,
  DoseOverview,
  HealthUnitOverview,
  ScenarioOverview,
  MargemDeErro,
  ProcedenciaDaBase,
  VaccinationGap,
  VaccinationGapSummary,
} from '@/types/domain'
import type {
  AuditEntry,
  CoverageOverview,
  DataQuality,
  Experiment,
  ReportDefinition,
  BaseResumo,
  SystemComponent,
} from '@/types/operations'
import type {
  ChatMessage,
  Conversation,
  ConversationSummary,
  EventoDaIris,
} from '@/features/assistant/types'

/** Serialização dos filtros globais para a query string. */
function filterQuery(filters: GlobalFilters) {
  return {
    periodo: filters.period,
    /*
      `todos` viaja EXPLÍCITO quando não há estado escolhido.

      Enviar `null` faz o parâmetro sumir da query, e ausência na API significa
      "o padrão", que é São Paulo — herança de quando a base só tinha SP. Com o
      filtro nascendo em "todos os estados", omitir era pedir o Brasil e receber
      um estado, sem nada na tela dizendo isso.
    */
    uf: filters.uf ?? 'todos',
    municipio: filters.municipalityId,
    faixaEtaria: filters.ageGroup,
    sexo: filters.sex,
    dose: filters.dose,
  }
}

/* ------------------------------------------------------------------ auth */

/* ----------------------------------------------------------- privacidade */

/** O que o servidor guardou do consentimento de cookies deste navegador (cookie assinado). */
export interface ConsentimentoDoServidor {
  versao: number
  confirmadoEm: string
  preferencias: boolean
  metricas: boolean
}

/**
 * Consentimento de cookies validado pelo servidor. A escolha vive num cookie assinado: se a pessoa
 * apaga os cookies do navegador, o servidor passa a responder `valido: false` e o aviso volta.
 */
export const privacyService = {
  consentimento: () =>
    backendRequest<{ valido: boolean; consentimento: ConsentimentoDoServidor | null }>(
      '/privacidade/consentimento',
    ),
  registrarConsentimento: (escolhas: { preferencias: boolean; metricas: boolean }) =>
    backendRequest<{ ok: true; consentimento: ConsentimentoDoServidor }>('/privacidade/consentimento', {
      method: 'POST',
      body: escolhas,
    }),
  removerConsentimento: () =>
    backendRequest<{ ok: true }>('/privacidade/consentimento', { method: 'DELETE' }),
}

export const authService = {
  /**
   * Login real: o Postgres valida a senha (bcrypt) e devolve o JWT.
   *
   * Se o backend respondeu "não" — credenciais erradas, acesso bloqueado,
   * solicitação ainda pendente — esse "não" é final. Só falha de REDE cai na
   * demonstração, e só quando a demonstração está LIGADA: com os dados reais
   * configurados, backend fora do ar tem que aparecer como serviço fora do ar
   * e não como um login que funcionou.
   */
  signIn: async (email: string, password: string, remember: boolean) => {
    try {
      const session = await backendRequest<Session>('/auth/login', {
        method: 'POST',
        body: { email, password, remember },
      })
      return session
    } catch (causa) {
      if (causa instanceof ApiError && causa.status > 0) throw causa
      /* Rede caída é rede caída — e não um login que funcionou. */
      throw new ApiError('O serviço de autenticação está fora do ar.', 0, 'indisponivel')
    }
  },

  /**
   * Saída registrada.
   *
   * O backend já auditava o logout e ninguém nunca o chamava: a auditoria
   * mostrava todo mundo entrando e nunca saindo. Melhor esforço — sair da
   * plataforma não pode depender de a rede responder.
   */
  signOut: (email: string) =>
    backendRequest<{ ok: true }>('/auth/logout', {
      method: 'POST',
      body: { email },
      keepalive: true,
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined),

  /**
   * Solicitação de acesso.
   *
   * A conta nasce `pendente` e o código sai por e-mail no mesmo instante — o
   * perfil só é liberado em `verificarCodigo`.
   */
  requestAccess: (dados: {
    nome: string
    email: string
    senha: string
    /** O cargo escolhido; ausente no cadastro normal (o servidor decide). */
    papel?: string
    instituicao?: string
    motivo?: string
    questionario?: Record<string, unknown>
  }) =>
    backendRequest<{ ok: true; codigoDemonstracao?: string }>('/auth/solicitar-acesso', {
      method: 'POST',
      body: dados,
    }),

  /** Libera este navegador com o código e abre a sessão. */
  verificarDispositivo: async (email: string, senha: string, codigo: string) => {
    const session = await backendRequest<Session>('/auth/verificar-dispositivo', {
      method: 'POST',
      body: { email, senha, codigo },
    })
    return session
  },

  /** Confere o código do e-mail e devolve a sessão já aberta. */
  verificarCodigo: async (email: string, codigo: string) => {
    const session = await backendRequest<Session>('/auth/verificar-codigo', {
      method: 'POST',
      body: { email, codigo },
    })
    return session
  },

  reenviarCodigo: (email: string, proposito: 'verificacao' | 'recuperacao' | 'dispositivo') =>
    backendRequest<{ ok: true; codigoDemonstracao?: string }>('/auth/reenviar-codigo', {
      method: 'POST',
      body: { email, proposito },
    }),

  requestPasswordReset: (email: string) =>
    backendRequest<{ ok: true; codigoDemonstracao?: string }>('/auth/recuperar-senha', {
      method: 'POST',
      body: { email },
    }),

  /** Passo 2 da recuperação: código + senha nova. Não devolve sessão de propósito. */
  redefinirSenha: (email: string, codigo: string, senha: string) =>
    backendRequest<{ ok: true }>('/auth/redefinir-senha', {
      method: 'POST',
      body: { email, codigo, senha },
    }),

  /**
   * Os cargos e quais ainda não têm titular — o dropdown do cadastro.
   *
   * `modo` vem do servidor: `cargos` enquanto há cargo livre; `normal` quando os
   * quatro têm titular, e aí a pessoa entra como visualizador aguardando
   * aprovação, sem escolher cargo.
   */
  papeis: () =>
    backendRequest<{
      papeis: PapelDoSistema[]
      cadastroAberto: boolean
      modo: 'cargos' | 'normal'
    }>('/auth/papeis'),
}

/**
 * A conta de quem está logado.
 *
 * Tudo aqui é do próprio usuário e o servidor tira o id do token — nenhuma
 * dessas chamadas aceita "de quem" como parâmetro.
 */
export const meService = {
  /** Confere a sessão salva contra o servidor e devolve o usuário atual. */
  perfil: () => backendRequest<{ user: User }>('/me').then((r) => r.user),

  salvarPerfil: (dados: { nome?: string; instituicao?: string | null }) =>
    backendRequest<{ user: User }>('/me', { method: 'PATCH', body: dados }).then((r) => r.user),

  preferencias: () =>
    backendRequest<{ preferencias: Preferencias }>('/me/preferencias').then((r) => r.preferencias),

  /** Troca a senha. Exige a atual — sessão aberta não é prova de identidade. */
  trocarSenha: (senhaAtual: string, senhaNova: string) =>
    backendRequest<{ ok: true }>('/me/senha', { method: 'POST', body: { senhaAtual, senhaNova } }),

  /** Exclui a própria conta (exige a senha). Exigência da LGPD. */
  excluirConta: (senha: string) =>
    backendRequest<{ ok: true }>('/me', { method: 'DELETE', body: { senha } }),

  /** Passo 1 da troca de e-mail: o código vai para o endereço NOVO. */
  pedirTrocaDeEmail: (senha: string, email: string) =>
    backendRequest<{ ok: true }>('/me/email', { method: 'POST', body: { senha, email } }),

  /** Passo 2: o código de volta confirma a posse e efetiva a troca. */
  confirmarTrocaDeEmail: (email: string, codigo: string) =>
    backendRequest<{ user: User }>('/me/email/confirmar', {
      method: 'POST',
      body: { email, codigo },
    }).then((r) => r.user),

  /** Navegadores que já passaram pela verificação por código. */
  dispositivos: () =>
    backendRequest<{ dispositivos: DispositivoLiberado[] }>('/me/dispositivos').then(
      (r) => r.dispositivos,
    ),

  /** Revoga um navegador: a próxima entrada dele volta a pedir código. */
  revogarDispositivo: (id: string) =>
    backendRequest<{ ok: true }>(`/me/dispositivos/${id}`, { method: 'DELETE' }),

  /** Os números do próprio uso — todos contados no banco, nenhum estimado. */
  resumo: () => backendRequest<ResumoDoPerfil>('/me/resumo'),

  /** Define ou remove (`null`) a logo institucional. Vai para disco, não para o banco. */
  salvarLogo: (logo: string | null) =>
    backendRequest<{ user: User }>('/me/logo', { method: 'PUT', body: { logo } }).then(
      (r) => r.user,
    ),

  /** Define ou remove (`null`) a foto do perfil. */
  salvarAvatar: (avatar: string | null) =>
    backendRequest<{ user: User }>('/me/avatar', { method: 'PUT', body: { avatar } }).then(
      (r) => r.user,
    ),

  salvarPreferencias: (preferencias: Preferencias) =>
    backendRequest<{ preferencias: Preferencias }>('/me/preferencias', {
      method: 'PUT',
      body: { preferencias },
    }).then((r) => r.preferencias),
}

export type { LoginFailure }

/* ------------------------------------------------------------- dashboard */

export const dashboardService = {
  summary: (filters: GlobalFilters) =>
    apiRequest<DashboardSummary>('/dashboard', { query: filterQuery(filters) }),
}

/* ---------------------------------------------------------- municipality */

export interface MunicipalityListParams {
  search?: string
  uf?: string | null
  sort?: 'maior-cobertura' | 'menor-cobertura' | 'maior-risco' | 'maior-queda' | 'maior-crescimento'
  page?: number
  pageSize?: number
}

export interface MunicipalityListResult {
  items: MunicipalitySummary[]
  total: number
  page: number
  pageSize: number
  /*
   * A procedência viaja com o dado, e não ao lado dele.
   *
   * A API já declarava `source`, `sourceUrl` e `period` em toda resposta de
   * recorte; o tipo do cliente é que não os enxergava, então nenhuma tela podia
   * mostrá-los sem inventar texto. Declarados aqui, o rodapé de fonte de cada
   * tela lê da MESMA resposta que produziu os números — que é a única forma de a
   * procedência não descolar do dado que ela descreve.
   */
  source: string
  sourceUrl?: string | null
  period: string
}

/**
 * Um municipio como o SELETOR precisa dele: identidade, e nada mais.
 *
 * Nao e um `MunicipalitySummary` com os campos nulos — e outra coisa. O resumo
 * carrega medidas, e uma medida nula ali significa "medida ausente na base".
 * Aqui nao ha medida nenhuma porque nenhuma foi consultada, e emprestar o tipo
 * do resumo faria a lista AFIRMAR ausencia que ela nao mediu.
 */
export interface MunicipioParaSelecao {
  id: string
  name: string
  uf: string
}

export const municipalityService = {
  list: (filters: GlobalFilters, params: MunicipalityListParams) =>
    apiRequest<MunicipalityListResult>('/municipios', {
      query: {
        ...filterQuery(filters),
        busca: params.search,
        ordem: params.sort,
        pagina: params.page,
        tamanho: params.pageSize,
      },
    }),

  detail: (id: string, filters: GlobalFilters) =>
    apiRequest<MunicipalityDetail>(`/municipios/${id}`, { query: filterQuery(filters) }),

  /**
   * Busca COM MEDIDA, para a paleta de comandos.
   *
   * A paleta mostra a cobertura ao lado de cada nome, entao ela precisa do
   * resumo — e por isso continua com teto. Ela tambem so consulta a partir de
   * dois caracteres, o que mantem o resultado pequeno por construcao.
   */
  search: (term: string) =>
    apiRequest<MunicipalitySummary[]>('/municipios/busca', {
      query: { termo: term, limite: 20 },
    }),

  /**
   * A lista de escolha do seletor: TODOS os municipios, so a identidade.
   *
   * ## Sem teto, de proposito
   *
   * Havia um limite de 1.000, herdado do caminho caro. Com "todos os estados"
   * ele escondia 4.571 municipios sem dizer — e uma lista que corta em silencio
   * ensina quem procura que o item nao existe. Um seletor de escolha unica tem
   * de mostrar o conjunto inteiro de onde se escolhe.
   *
   * ## O que torna isso barato
   *
   * `campos=lista` devolve tres campos por municipio e nao consulta medida
   * nenhuma. Os 5.571 sao servidos comprimidos pela API. Ver a rota
   * `/municipios/busca`.
   */
  /*
    A UF vai EXPLICITA, inclusive quando é "todos".

    Sem o parâmetro, `lerRecorte` cai no padrão — que é São Paulo — e a lista
    voltava com 645 nomes mesmo com "Todos os estados" escolhido na barra.
    Procurar "Vitória" não achava nada, e a conclusão natural de quem procura é
    que o município não está na base. Ele está: a pergunta é que estava
    restrita, sem dizer.
  */
  listaParaSelecao: (term: string, uf: string | null) =>
    apiRequest<MunicipioParaSelecao[]>('/municipios/busca', {
      query: { termo: term, campos: 'lista', uf: uf ?? 'todos' },
    }),
}

/* -------------------------------------------------------------------- map */

export const mapService = {
  values: (filters: GlobalFilters, indicator: MapIndicator) =>
    apiRequest<{
      items: MapFeatureValue[]
      thresholds: number[]
      source: string
      sourceUrl?: string | null
      period: string
      /* Opcional: a API real devolve, as fixtures do modo demonstração não. */
      alcance?: AlcanceDoMapa
    }>('/mapa', {
      query: { ...filterQuery(filters), indicador: indicator },
    }),
}

/* ------------------------------------------------------------------ lacuna */

/**
 * A pergunta do produto: quantas PESSOAS faltam vacinar.
 *
 * Separada de `coverageService` de propósito. Cobertura é percentual e a
 * lacuna é headcount, e as duas se comportam diferente sob soma: somar o
 * percentual de dois sexos não produz número nenhum, somar as pessoas que
 * faltam produz exatamente o que a pergunta pede. Misturar as duas num
 * serviço só convidaria a somar a errada.
 */
export const gapService = {
  byMunicipality: (filters: GlobalFilters) =>
    apiRequest<{
      items: VaccinationGap[]
      summary: VaccinationGapSummary | null
      source: string
      sourceUrl?: string | null
      period: string
    }>('/lacuna', { query: filterQuery(filters) }),
}

/* ------------------------------------------------------------- predictions */

export const predictionService = {
  result: (filters: GlobalFilters, horizonYears: number) =>
    apiRequest<PredictionResult>('/predicoes', {
      query: { ...filterQuery(filters), horizonte: horizonYears },
    }),

  model: () => apiRequest<ModelInfo>('/modelos/ativo'),
}

/* -------------------------------------------------------------------- risk */

export const riskService = {
  distribution: (filters: GlobalFilters) =>
    apiRequest<{
      distribution: RiskDistribution[] | null
      ranking: MunicipalitySummary[]
      /* Ver `MunicipalityListResult`: a procedência vem junto do recorte. */
      source: string
      sourceUrl?: string | null
      period: string
    }>('/risco', { query: filterQuery(filters) }),
}

/* ------------------------------------------------------------------ alerts */

/**
 * Alertas — reais quando há sessão do backend.
 *
 * O texto de cada alerta ainda é de demonstração (depende da API
 * epidemiológica), mas o ESTADO é do servidor: reconhecer, resolver e marcar
 * como lido persistem e valem por usuário. Antes tudo isso morria no F5, porque
 * o mock não tem para onde escrever.
 */
export const alertService = {
  list: () =>
    assistantBackend.disponivel()
      ? backendRequest<Alert[]>('/alertas')
      : apiRequest<Alert[]>('/alertas'),

  notifications: () =>
    assistantBackend.disponivel()
      ? backendRequest<Notification[]>('/notificacoes')
      : apiRequest<Notification[]>('/notificacoes'),

  marcarLido: (id: string) =>
    backendRequest<{ ok: true }>(`/alertas/${id}/lido`, { method: 'POST' }),

  marcarTodosLidos: () => backendRequest<{ ok: true }>('/alertas/lidos', { method: 'POST' }),

  mudarSituacao: (id: string, situacao: 'aberto' | 'reconhecido' | 'resolvido') =>
    backendRequest<Alert>(`/alertas/${id}`, { method: 'PATCH', body: { situacao } }),
}

export const campaignService = {
  list: () =>
    apiRequest<{
      items: Campaign[]
      /* Ver `MunicipalityListResult`: a procedência vem junto do recorte. */
      source: string
      sourceUrl?: string | null
      period: string
    }>('/campanhas'),
}

/* ------------------------------------------------------ módulos adicionais */

export const cohortService = {
  overview: (filters: GlobalFilters) =>
    apiRequest<CohortOverview>('/coortes', { query: filterQuery(filters) }),
}

export const doseService = {
  overview: (filters: GlobalFilters) =>
    apiRequest<DoseOverview>('/doses', { query: filterQuery(filters) }),
}

export const healthUnitService = {
  overview: (filters: GlobalFilters) =>
    apiRequest<HealthUnitOverview>('/unidades', { query: filterQuery(filters) }),
}

export const scenarioService = {
  overview: () => apiRequest<ScenarioOverview>('/cenarios'),
}

export const anomalyService = {
  overview: () => apiRequest<AnomalyOverview>('/anomalias'),
}

/* ------------------------------------------------- ciência, dados e gestão */

export const coverageService = {
  overview: (filters: GlobalFilters) =>
    apiRequest<CoverageOverview>('/cobertura', { query: filterQuery(filters) }),
}

/** Até que mês a base está completa em todo o país (calculado do dado, nunca fixo na tela). */
export interface Completude {
  anoInicial: number
  anoFinal: number
  primeiroMesDaSerieMensal?: { ano: number; mes: number; rotulo: string }
  completoAte: { ano: number; mes: number; rotulo: string } | null
  ultimoMesCompleto: { ano: number; mes: number; rotulo: string } | null
  ultimoMesComDado: { ano: number; mes: number; rotulo: string } | null
  ultimoMesEhParcial?: boolean
  lacunas: Array<{ ano: number; mes: number; rotulo: string; motivo: string }>
}

/** Hub de exportação: o catálogo de conjuntos de dados do HPV e cada conjunto já em linhas e colunas. */
export interface ConjuntoDeExportacao {
  id: string
  grupo: string
  titulo: string
  descricao: string
  filtros: Array<'periodo' | 'uf' | 'sexo'>
  colunas: number
  formatos: Array<'xlsx' | 'pdf'>
}
export interface CatalogoDeExportacao {
  anoInicial: number
  anoFinal: number
  atualizadoEm: string
  conjuntos: ConjuntoDeExportacao[]
}
export interface ConjuntoPronto {
  id: string
  titulo: string
  cabecalho: string[]
  linhas: Array<Array<string | number | null>>
  totalLinhas: number
  truncado: boolean
  formatos: Array<'xlsx' | 'pdf'>
  recorte: { inicio: number; fim: number; uf: string; sexo: string }
  fonte: string
  ressalvas: string[]
  geradoEm: string
}

export const exportacaoService = {
  catalogo: () => apiRequest<CatalogoDeExportacao>('/exportacao'),
  conjunto: (id: string, query: { periodo: string; uf: string; sexo: string }) =>
    apiRequest<ConjuntoPronto>(`/exportacao/${id}`, { query }),
}

export const dataService = {
  completude: () => apiRequest<Completude>('/dados/completude'),
  sources: () => apiRequest<DataSource[]>('/dados/fontes'),
  quality: () => apiRequest<DataQuality>('/dados/qualidade'),
  /** A procedência da BASE — uma para todas as fontes, não uma por fonte. */
  provenance: () => apiRequest<ProcedenciaDaBase | null>('/dados/procedencia'),
  /**
   * Margem de erro da estimativa, com o escopo em que ela vale.
   *
   * Hoje `municipal_pp` volta `null` — a validação existente é estadual, nível
   * em que o método é quase exato por construção, e a municipal depende do
   * Gate 2. Publicar isso é o oposto de esconder: uma plataforma que ordena 645
   * municípios por cobertura precisa dizer quando não sabe o tamanho do próprio
   * erro, senão a terceira casa do ranking parece mais firme do que é.
   */
  margemDeErro: () => apiRequest<MargemDeErro>('/dados/margem-erro'),
}

export const modelService = {
  active: () => apiRequest<ModelInfo>('/modelos/ativo'),
  experiments: () => apiRequest<Experiment[]>('/modelos/experimentos'),
}

export const reportService = {
  list: () => apiRequest<ReportDefinition[]>('/relatorios'),
}

export interface AuditFilters extends Record<string, string | undefined> {
  usuario?: string
  acao?: string
  resultado?: string
}

/**
 * Administração — no backend real.
 *
 * As três telas liam fixtures enquanto o servidor já respondia de verdade: a
 * auditoria gravava cada login, logout e alteração de perfil, e a tela mostrava
 * eventos inventados. Uma tela de auditoria que não mostra o que aconteceu é
 * pior que nenhuma, porque parece que alguém está olhando.
 */
export const adminService = {
  users: () => backendRequest<{ usuarios: User[] }>('/admin/usuarios').then((r) => r.usuarios),

  /**
   * As mutações de usuário — que até agora não existiam.
   *
   * A tela de usuários escrevia no cache do TanStack Query e avisava, num
   * toast, que a mudança "vale nesta sessão". O backend já tinha as rotas
   * prontas, com validação e log de auditoria; faltava alguém chamá-las. Cache
   * serve para atualização otimista, nunca para simular que algo persistiu.
   */
  criarUsuario: (dados: {
    email: string
    nome: string
    papel: Role
    instituicao?: string
    senha: string
    /** Confirma a troca do dono de um cargo de login único (ele passa a visualizador). */
    substituir?: boolean
  }) =>
    backendRequest<{ usuario: User }>('/admin/usuarios', {
      method: 'POST',
      body: dados,
    }).then((r) => r.usuario),

  atualizarUsuario: (
    id: string,
    dados: { nome?: string; papel?: Role; situacao?: User['status']; substituir?: boolean },
  ) =>
    backendRequest<{ usuario: User }>(`/admin/usuarios/${id}`, {
      method: 'PATCH',
      body: dados,
    }).then((r) => r.usuario),

  /**
   * Apaga um acesso, de vez.
   *
   * Não confundir com `atualizarUsuario({ situacao: 'inativo' })`: aquele fecha
   * a porta e preserva o histórico; este remove a pessoa e, por cascata do
   * esquema, conversas, mensagens, alertas lidos, dispositivos e códigos. É
   * para cadastro feito por engano, não para quem saiu da equipe.
   *
   * O backend recusa dois casos com 409: apagar a si mesmo, e apagar o último
   * administrador ativo.
   */
  apagarUsuario: (id: string) =>
    backendRequest<{ ok: true }>(`/admin/usuarios/${id}`, { method: 'DELETE' }),

  redefinirSenhaDeUsuario: (id: string, senha: string) =>
    backendRequest<{ ok: true }>(`/admin/usuarios/${id}/senha`, {
      method: 'POST',
      body: { senha },
    }),

  /**
   * Auditoria.
   *
   * O servidor guarda o vocabulário dele (`login.sucesso`, `admin.usuario.senha`)
   * e a tela tem outro (ação, recurso, resultado). A tradução mora aqui, num
   * lugar só — espalhá-la pelos componentes faria cada um inventar o próprio
   * rótulo para o mesmo evento.
   */
  audit: (filters: AuditFilters) =>
    backendRequest<{ logs: LinhaDeAuditoria[] }>(
      `/admin/logs?limite=200${filters.acao ? `&evento=${encodeURIComponent(filters.acao)}` : ''}`,
    ).then((r) => r.logs.map(paraEntradaDeAuditoria)),

  system: () =>
    backendRequest<{ componentes: SystemComponent[]; base: BaseResumo | null }>('/admin/sistema'),

  /** Manda um e-mail de teste para o próprio administrador. */
  emailTeste: () =>
    backendRequest<{ enviadoPara: string }>('/admin/sistema/email-teste', { method: 'POST' }),

  configuracoes: () =>
    backendRequest<{ configuracoes: Configuracao[] }>('/admin/configuracoes').then(
      (r) => r.configuracoes,
    ),

  salvarConfiguracoes: (configuracoes: Record<string, unknown>) =>
    backendRequest<{ ok: true }>('/admin/configuracoes', {
      method: 'PUT',
      body: { configuracoes },
    }),
}

export interface DispositivoLiberado {
  id: string
  rotulo: string
  ip: string | null
  criadoEm: string
  ultimoUsoEm: string
}

export interface ResumoDoPerfil {
  conversas: number
  perguntas: number
  dispositivos: number
  alertasTratados: number
  membroDesde: string
  ultimoAcesso: string | null
}

export interface Configuracao {
  chave: string
  valor: unknown
  descricao: string | null
  atualizadaEm: string
}

interface LinhaDeAuditoria {
  id: string
  event: string
  email: string | null
  detail: unknown
  ip: string | null
  createdAt: string
}

/** `login.bloqueado` → recurso "login", ação "bloqueado". */
function paraEntradaDeAuditoria(linha: LinhaDeAuditoria): AuditEntry {
  const [recurso, ...resto] = linha.event.split('.')
  const acao = resto.join('.') || 'evento'
  /* Falha, bloqueio e negação são o mesmo desfecho para quem audita: não
     aconteceu. `erro` fica reservado ao que quebrou do lado do servidor. */
  const resultado: AuditEntry['result'] = /falha|bloqueado|pendente|nao-verificado/.test(acao)
    ? 'negado'
    : /erro/.test(linha.event)
      ? 'erro'
      : 'sucesso'

  return {
    id: linha.id,
    at: linha.createdAt,
    userName: linha.email?.split('@')[0] ?? 'sistema',
    /* Evento sem conta (acesso anônimo ou do próprio sistema): diz isso em vez de um traço. */
    userEmail: linha.email ?? 'Sem conta identificada',
    action: acao,
    resource: recurso ?? linha.event,
    result: resultado,
    ip: linha.ip ?? 'IP não registrado',
  }
}

/* --------------------------------------------------------------- assistant */

/**
 * Chamada autenticada ao backend do Assistente.
 *
 * O backend real e o caminho de demonstração (mocks) devolvem os mesmos
 * formatos; a diferença está na origem e no token. Sem token do backend, a
 * plataforma segue com os mocks como sempre.
 */
/** Corpo aceito pelo cliente do backend — objetos são serializados aqui. */
interface BackendInit extends Omit<RequestInit, 'body'> {
  body?: unknown
}

async function backendRequest<T>(path: string, init: BackendInit = {}): Promise<T> {
  const sessao = useAuthStore.getState()
  const usuarioId = sessao.user?.id
  const revisao = sessao.sessionRevision
  const { body, ...resto } = init
  const response = await fetch(`${assistantBackend.baseUrl}${path}`, {
    ...resto,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      /* Vai em toda chamada, e não só no login: o servidor marca o último uso
         do navegador, que é o que alimenta a lista de dispositivos do perfil. */
      'X-Dispositivo': idDoDispositivo(),
      ...(init.headers ?? {}),
    },
    body:
      body !== undefined &&
      typeof body === 'object' &&
      !(body instanceof FormData) &&
      !(body instanceof Blob)
        ? JSON.stringify(body)
        : (body as BodyInit | undefined),
  })
  if (!response.ok) {
    /*
     * Sessão do Assistente só cai quando HAVIA sessão.
     *
     * Um 401 do próprio login (senha errada) não é sessão expirada — derrubar
     * a sessão aqui faria o login limpar um estado que ele estava tentando
     * criar.
     */
    if (response.status === 401 && usuarioId && !path.startsWith('/auth/')) {
      void confirmarQueASessaoMorreu(usuarioId, revisao)
    }
    /*
     * A mensagem e o CÓDIGO vêm do servidor.
     *
     * Antes o código era sempre `null`, e a tela de login — que escolhe o
     * texto pelo código — caía em "e-mail ou senha incorretos" para tudo:
     * acesso bloqueado e solicitação pendente apareciam como senha errada.
     */
    const payload = (await response.json().catch(() => null)) as {
      message?: string
      code?: string
      retryAfter?: number
      codigoDemonstracao?: string
    } | null
    const headerRetry = Number(response.headers.get('Retry-After') ?? 0)
    const retryAfter =
      typeof payload?.retryAfter === 'number' && payload.retryAfter > 0
        ? payload.retryAfter
        : headerRetry > 0
          ? headerRetry
          : null
    throw new ApiError(
      payload?.message ?? 'Não foi possível concluir a solicitação.',
      response.status,
      payload?.code ?? null,
      retryAfter,
      payload?.codigoDemonstracao ?? null,
    )
  }
  return (await response.json()) as T
}

export const assistantService = {
  /**
   * A Nira responde?
   *
   * Sempre `true`: a tela da Nira abre sempre; sem chave de nenhum motor, o envio responde 503
   * e a conversa mostra o aviso de "sem motor".
   */
  disponivel: () =>
    backendRequest<{ disponivel: boolean }>('/assistente/disponivel').then((r) => r.disponivel),

  /**
   * A instalação tem transcrição configurada?
   *
   * O botão de microfone depende disto. Gravar para depois receber 501 seria
   * pedir permissão de microfone à toa — e é o defeito que a versão anterior
   * tinha, quando o botão aparecia por a API do navegador existir sem funcionar.
   */
  transcricaoDisponivel: () =>
    backendRequest<{ disponivel: boolean }>('/assistente/transcricao/disponivel').then(
      (r) => r.disponivel,
    ),

  /** Manda o áudio ditado e recebe o texto. O limite de 10 MB é do servidor. */
  transcrever: (audio: string) =>
    backendRequest<{ texto: string }>('/assistente/transcrever', {
      method: 'POST',
      body: { audio },
    }).then((r) => r.texto),

  /**
   * Sobe um anexo e recebe o texto que o Assistente vai ler.
   *
   * O arquivo vai cru, não em base64: um `Blob` no corpo com o nome em
   * cabeçalho. Em base64 dentro de JSON, 100 MB viram 133 MB de string, e o
   * navegador precisaria montar essa string inteira na memória antes de enviar
   * o primeiro byte.
   *
   * Áudio entra por aqui também — quem decide entre transcrever e descompactar
   * é o servidor, pela extensão.
   */
  extrairAnexo: (arquivo: File) =>
    backendRequest<{ nome: string; texto: string; caracteres: number; cortado: boolean }>(
      '/assistente/anexo',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          /* `encodeURIComponent` porque cabeçalho HTTP é latin-1: um nome com
             acento derruba o `fetch` antes de sair. O servidor decodifica. */
          'X-Nome-Arquivo': encodeURIComponent(arquivo.name),
        },
        body: arquivo,
      },
    ),

  conversations: () =>
    assistantBackend.disponivel()
      ? backendRequest<ConversationSummary[]>('/assistente/conversas')
      : apiRequest<ConversationSummary[]>('/assistente/conversas'),

  conversation: (id: string) =>
    assistantBackend.disponivel()
      ? backendRequest<Conversation>(`/assistente/conversas/${id}`)
      : apiRequest<Conversation>(`/assistente/conversas/${id}`),

  /** Apaga a conversa inteira. O servidor só apaga se ela for da conta logada. */
  apagarConversa: (id: string) =>
    backendRequest<{ ok: true }>(`/assistente/conversas/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  apagarMensagem: (conversaId: string, mensagemId: string) =>
    backendRequest<{ ok: true }>(
      `/assistente/conversas/${encodeURIComponent(conversaId)}/mensagens/${encodeURIComponent(mensagemId)}`,
      { method: 'DELETE' },
    ),

  /**
   * Envia a pergunta e devolve a resposta em pedaços.
   *
   * O streaming é lido aqui, e não no componente, para que a página só precise
   * consumir um iterador — a origem (SSE, chunked, mock) fica encapsulada.
   */
  async *ask(
    payload: {
      conversationId: string | null
      question: string
      context?: unknown
      /**
       * Varrer a base antes de responder.
       *
       * Campo próprio, e não uma marca no texto da pergunta: é o servidor que
       * decide quanto a varredura custa, e sniffar string para descobrir o modo
       * daria dois lugares para a mesma verdade.
       */
      pesquisaProfunda?: boolean
      /** Id do modelo escolhido no seletor — o backend guarda por conversa. */
      modelo?: string | null
      /** O recorte aplicado no painel — a Nira responde nele. */
      recorte?: {
        periodo: string
        uf: string | null
        faixaEtaria?: string
        sexo?: string
        dose?: string
      }
    },
    signal?: AbortSignal,
    /**
     * Avisa qual conversa o servidor usou — é o que dá continuidade ao fio.
     *
     * A primeira pergunta cria a conversa no servidor, e o id só vem no
     * cabeçalho. Sem ele a pergunta seguinte ia de novo com `conversationId:
     * null` e abria outra conversa — a Nira recomeçava do zero a cada mensagem.
     */
    aoAbrirConversa?: (conversaId: string) => void,
  ): AsyncGenerator<EventoDaIris> {
    const base = assistantBackend.disponivel() ? assistantBackend.baseUrl : API_URL
    const sessaoDaPergunta = useAuthStore.getState()

    const response = await fetch(`${base}/assistente/perguntar`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson',
      },
      body: JSON.stringify(payload),
      signal,
    })

    if (!response.ok || !response.body) {
      /* 401 derruba a sessão local, como no resto da plataforma; o resto vira
         erro com o status, para a tela distinguir servidor fora de sessão caída. */
      if (response.status === 401 && sessaoDaPergunta.user)
        void confirmarQueASessaoMorreu(sessaoDaPergunta.user.id, sessaoDaPergunta.sessionRevision)
      /* A mensagem do servidor diz o motivo (ex.: limite diário de perguntas). */
      const corpo = (await response.json().catch(() => null)) as {
        message?: string
        code?: string
      } | null
      throw new ApiError(
        corpo?.message ?? 'Não foi possível obter resposta da Nira.',
        response.status,
        corpo?.code ?? null,
      )
    }

    const conversaId = response.headers.get('X-Conversa-Id')
    if (conversaId) aoAbrirConversa?.(conversaId)

    yield* lerRespostaDaIris(response)
  },
}

/**
 * Lê a resposta da Nira em fluxo: NDJSON, um evento por linha.
 *
 * Um servidor de antes do NDJSON responde texto puro — cada pedaço vira um
 * evento de texto, e a conversa segue funcionando.
 */
export async function* lerRespostaDaIris(response: Response): AsyncGenerator<EventoDaIris> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const ndjson = (response.headers.get('Content-Type') ?? '').includes('ndjson')
  let resto = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const pedaco = decoder.decode(value, { stream: true })
    if (!ndjson) {
      yield { tipo: 'texto', texto: pedaco }
      continue
    }
    resto += pedaco
    let fim: number
    while ((fim = resto.indexOf('\n')) >= 0) {
      const linha = resto.slice(0, fim).trim()
      resto = resto.slice(fim + 1)
      if (linha) yield JSON.parse(linha) as EventoDaIris
    }
  }
  if (ndjson && resto.trim()) yield JSON.parse(resto) as EventoDaIris
}

export type { ChatMessage }
