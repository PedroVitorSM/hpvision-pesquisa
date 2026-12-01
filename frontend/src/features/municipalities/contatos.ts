import { apiRequest } from '@/services/apiClient'

export const SITUACOES_DE_CONTATO = ['a_contatar', 'contatado', 'em_acao', 'concluido'] as const
export type SituacaoDeContato = (typeof SITUACOES_DE_CONTATO)[number]

export const ROTULO_DA_SITUACAO: Record<SituacaoDeContato, string> = {
  a_contatar: 'A contatar',
  contatado: 'Contatado',
  em_acao: 'Em ação',
  concluido: 'Concluído',
}

export interface ContatoDeMunicipio {
  codIbge: string
  ano: number
  situacao: SituacaoDeContato
  observacao: string | null
  atualizadoEm: string
}

export interface ContatosDoAno {
  ano: number
  situacoes: readonly SituacaoDeContato[]
  contatos: ContatoDeMunicipio[]
}

export const contatosService = {
  doAno: (ano: number) => apiRequest<ContatosDoAno>('/contatos', { query: { ano } }),
  gravar: (codIbge: string, ano: number, situacao: SituacaoDeContato, observacao: string | null) =>
    apiRequest<ContatoDeMunicipio>(`/contatos/${codIbge}/${ano}`, {
      method: 'PUT',
      body: { situacao, observacao },
    }),
}

/** A situação que vale para o município: a registrada, ou "a_contatar" quando ainda não há registro. */
export function contatoDoMunicipio(
  dados: ContatosDoAno | undefined,
  codIbge: string,
): ContatoDeMunicipio {
  const achado = dados?.contatos.find((c) => c.codIbge === codIbge)
  return (
    achado ?? {
      codIbge,
      ano: dados?.ano ?? 0,
      situacao: 'a_contatar',
      observacao: null,
      atualizadoEm: '',
    }
  )
}
