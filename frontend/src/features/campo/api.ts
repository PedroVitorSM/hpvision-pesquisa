import { apiRequest } from '@/services/apiClient'

/** Por que as pessoas abordadas não vacinaram — as mesmas chaves do servidor. */
export const ROTULO_DO_MOTIVO: Record<string, string> = {
  medo_efeitos: 'Medo de efeitos adversos',
  desinformacao: 'Boatos e desinformação',
  nao_sabia: 'Não sabia que existia',
  sem_tempo_transporte: 'Sem tempo ou transporte',
  responsavel_ausente: 'Responsável ausente',
  ja_vacinado: 'Já estava vacinado',
  outro: 'Outro motivo',
}

export const ROTULO_DO_TIPO: Record<string, string> = {
  visita_domiciliar: 'Visita domiciliar',
  escola: 'Escola',
  mutirao: 'Mutirão',
  ligacao: 'Ligação',
}

export interface TotaisDeCampo {
  acoes: number
  abordados: number
  encaminhados: number
}

export interface CampoDoMunicipio extends TotaisDeCampo {
  codIbge: string
  ultima: string
  motivos: Record<string, number>
}

export interface PainelDeCampo {
  total: TotaisDeCampo & { motivos: Record<string, number> }
  porMunicipio: CampoDoMunicipio[]
  porMes: Array<TotaisDeCampo & { mes: string }>
  porTipo: Array<TotaisDeCampo & { tipo: string }>
  /** Quantas ações foram confirmadas como: biometria, senha ou nenhuma. */
  confirmacoes: Record<string, number>
}

export const campoService = {
  painel: () => apiRequest<PainelDeCampo>('/acoes/painel'),
}

/** O motivo mais citado, ou `null` sem nenhum. */
export function motivoPrincipal(motivos: Record<string, number>): string | null {
  const [chave] = Object.entries(motivos).sort((a, b) => b[1] - a[1])[0] ?? []
  return chave ? (ROTULO_DO_MOTIVO[chave] ?? chave) : null
}
