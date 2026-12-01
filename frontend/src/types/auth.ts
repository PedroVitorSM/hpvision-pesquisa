export type Role = 'administrador' | 'pesquisador' | 'analista' | 'visualizador'

/**
 * Permissões visuais (item 82). O frontend conhece o papel do usuário e não
 * renderiza o que ele não pode usar — além de proteger as rotas.
 */
export type Permission =
  | 'dashboard.ver'
  | 'mapa.ver'
  | 'cobertura.ver'
  | 'municipios.ver'
  | 'comparacao.ver'
  | 'predicoes.ver'
  | 'risco.ver'
  | 'assistente.usar'
  | 'alertas.ver'
  | 'campanhas.ver'
  | 'relatorios.gerar'
  | 'dados.ver'
  | 'modelos.ver'
  | 'modelos.experimentos.ver'
  | 'admin.usuarios'
  | 'admin.auditoria'
  | 'admin.sistema'

export interface User {
  id: string
  name: string
  email: string
  institution: string | null
  role: Role
  /**
   * Situação da conta. Espelha `SITUACOES_VALIDAS` do backend — as duas listas
   * precisam ser idênticas, e faltava `pendente` aqui: uma conta recém-criada
   * chegava com um valor que o tipo não previa.
   */
  status: 'ativo' | 'pendente' | 'inativo' | 'bloqueado'
  lastAccessAt: string | null
  /** Foto do perfil como data URI, ou `null` quando não há. */
  avatar?: string | null
  /** URL pública da logo institucional, ou `null`. */
  logo?: string | null
}

/** Sessão devolvida pelo servidor. O token vai no cookie HttpOnly, não aqui. */
export interface Session {
  user: User
}

/** Motivos de falha no login que a interface trata de forma distinta (item 9). */
export type LoginFailure = 'credenciais-invalidas' | 'usuario-bloqueado' | 'indisponivel'

/** Por que um papel não pode ser escolhido agora. */
export type MotivoDeIndisponibilidade = 'ocupado' | 'bloqueado' | 'indisponivel'

/**
 * Uma vaga de papel, como o servidor a descreve.
 *
 * `disponivel` e `motivo` vêm do backend e não são derivados aqui: quem decide
 * se um papel aceita dono é o banco, no instante da consulta. O que é do
 * frontend é a PROSA — o que o papel faz, que módulos alcança —, que vive em
 * `ROLE_EXPERIENCE`.
 */
export interface PapelDoSistema {
  papel: Role
  disponivel: boolean
  /** Ausente quando a vaga está livre. */
  motivo?: MotivoDeIndisponibilidade
}

/** O que a pessoa ajusta em Configurações, guardado no servidor. */
export interface Preferencias {
  tema?: 'light' | 'dark' | 'system'
  densidade?: 'confortavel' | 'compacta'
  telaInicial?: string
  lateralRecolhida?: boolean
  alertas?: Record<string, boolean>
  /** Passeio da Nira já visto (ou recusado), por versão do roteiro (decisão 021). */
  passeio?: { geral?: string }
}
