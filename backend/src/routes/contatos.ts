import { Router, type Request } from 'express'

import { pool } from '../db.js'
import { registrarLog } from '../logs.js'
import { exigirContaAtiva, falhar, somenteLeituraParaVisualizador, type LinhaUsuario } from '../usuarios.js'

/**
 * Acompanhamento de contato com cada município — `/api/contatos`.
 *
 * Qualquer conta ativa registra o contato, e o log guarda quem fez. Sem registro, o município
 * está "a_contatar".
 */
export const contatosRoutes = Router()

contatosRoutes.use('/contatos', exigirContaAtiva, somenteLeituraParaVisualizador)

export const SITUACOES = ['a_contatar', 'contatado', 'em_acao', 'concluido'] as const
export type Situacao = (typeof SITUACOES)[number]
const ANO_MINIMO = 2012
/** Aceita o ano corrente (a base já tem 2026); o padrão de leitura continua sendo o último ano fechado. */
const ANO_MAXIMO = Math.max(2026, new Date().getFullYear())
const ANO_PADRAO = 2025
const OBSERVACAO_MAXIMA = 500

export interface EntradaDeContato {
  codIbge: string
  ano: number
  situacao: Situacao
  observacao: string | null
  atualizadoEm: string
}

interface LinhaContato {
  cod_ibge: string
  ano: number
  situacao: Situacao
  observacao: string | null
  atualizado_em: Date
}

/** Confere código, ano, situação e observação. Devolve o motivo do erro, ou null. */
export function motivoInvalidoDeContato(codIbge: unknown, ano: unknown, situacao: unknown, observacao: unknown): string | null {
  if (typeof codIbge !== 'string' || !/^\d{7}$/.test(codIbge)) return 'Código IBGE deve ter 7 dígitos.'
  if (typeof ano !== 'number' || !Number.isInteger(ano) || ano < ANO_MINIMO || ano > ANO_MAXIMO) {
    return `Ano deve estar entre ${ANO_MINIMO} e ${ANO_MAXIMO}.`
  }
  if (typeof situacao !== 'string' || !(SITUACOES as readonly string[]).includes(situacao)) {
    return `Situação deve ser ${SITUACOES.join(', ')}.`
  }
  if (observacao !== undefined && observacao !== null) {
    if (typeof observacao !== 'string' || observacao.length > OBSERVACAO_MAXIMA) {
      return `Observação deve ser texto de até ${OBSERVACAO_MAXIMA} caracteres.`
    }
  }
  return null
}

const paraContato = (l: LinhaContato): EntradaDeContato => ({
  codIbge: l.cod_ibge,
  ano: l.ano,
  situacao: l.situacao,
  observacao: l.observacao,
  atualizadoEm: l.atualizado_em.toISOString(),
})

contatosRoutes.get('/contatos', async (request, response) => {
  const ano = Number(request.query.ano ?? ANO_PADRAO)
  if (!Number.isInteger(ano) || ano < ANO_MINIMO || ano > ANO_MAXIMO) {
    falhar(response, 400, 'dados-invalidos', `Ano deve estar entre ${ANO_MINIMO} e ${ANO_MAXIMO}.`)
    return
  }
  const r = await pool.query<LinhaContato>(
    `SELECT cod_ibge, ano, situacao, observacao, atualizado_em FROM contatos_municipais WHERE ano = $1 ORDER BY cod_ibge`,
    [ano],
  )
  response.json({ ano, situacoes: SITUACOES, contatos: r.rows.map(paraContato) })
})

contatosRoutes.put('/contatos/:codIbge/:ano', async (request: Request, response) => {
  const ano = Number(request.params.ano)
  const corpo = (request.body ?? {}) as { situacao?: unknown; observacao?: unknown; atualizadoEm?: unknown }
  const erro = motivoInvalidoDeContato(request.params.codIbge, ano, corpo.situacao, corpo.observacao)
  if (erro) {
    falhar(response, 400, 'dados-invalidos', erro)
    return
  }
  /* Gravação feita offline pelo app traz a hora em que a pessoa a fez; só vale se for mais nova que a guardada. */
  const feitoEm = typeof corpo.atualizadoEm === 'string' ? new Date(corpo.atualizadoEm) : null
  if (feitoEm && Number.isNaN(feitoEm.getTime())) {
    falhar(response, 400, 'dados-invalidos', 'atualizadoEm deve ser uma data ISO 8601.')
    return
  }
  const quem = request.conta as LinhaUsuario
  const observacao = typeof corpo.observacao === 'string' ? corpo.observacao.trim() || null : null
  const r = await pool.query<LinhaContato>(
    `INSERT INTO contatos_municipais (cod_ibge, ano, situacao, observacao, registrado_por, atualizado_em)
     VALUES ($1, $2, $3, $4, $5, LEAST(COALESCE($6::timestamptz, now()), now()))
     ON CONFLICT (cod_ibge, ano)
     DO UPDATE SET situacao = EXCLUDED.situacao, observacao = EXCLUDED.observacao,
                   registrado_por = EXCLUDED.registrado_por, atualizado_em = EXCLUDED.atualizado_em
        WHERE contatos_municipais.atualizado_em <= EXCLUDED.atualizado_em
     RETURNING cod_ibge, ano, situacao, observacao, atualizado_em`,
    [request.params.codIbge, ano, corpo.situacao, observacao, quem.id, feitoEm],
  )
  /* Sem linha devolvida, a gravação era mais velha que a guardada: o app recebe o que ficou valendo. */
  const valendo =
    r.rows[0] ??
    (
      await pool.query<LinhaContato>(
        `SELECT cod_ibge, ano, situacao, observacao, atualizado_em FROM contatos_municipais WHERE cod_ibge = $1 AND ano = $2`,
        [request.params.codIbge, ano],
      )
    ).rows[0]!
  await registrarLog('contato.registrado', request, { codIbge: request.params.codIbge, ano, situacao: corpo.situacao })
  response.json(paraContato(valendo))
})
