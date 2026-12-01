import { Router, type Request } from 'express'

import { pool } from '../db.js'
import { registrarLog } from '../logs.js'
import { exigirAdministrador, exigirContaAtiva, falhar, type LinhaUsuario } from '../usuarios.js'

/**
 * Metas de cobertura — `/api/metas`.
 *
 * Meta é por município e ano. Sem linha gravada, vale a referência de 90%, a
 * mesma da API de dados. Qualquer conta ativa lê; só administrador grava, e cada
 * gravação sai no log com o autor.
 */
export const metasRoutes = Router()

metasRoutes.use('/metas', exigirContaAtiva)

export const META_PADRAO = 90
const ANO_MINIMO = 2012
/** Aceita o ano corrente (a base já tem 2026); o padrão de leitura continua sendo o último ano fechado. */
const ANO_MAXIMO = Math.max(2026, new Date().getFullYear())
const ANO_PADRAO = 2025

export interface EntradaDeMeta {
  codIbge: string
  ano: number
  metaPercentual: number
  atualizadaEm: string
}

interface LinhaMeta {
  cod_ibge: string
  ano: number
  meta_percentual: string
  atualizada_em: Date
}

/** Confere cod, ano e meta antes de gravar. Devolve o motivo do erro, ou null. */
export function motivoInvalido(codIbge: unknown, ano: unknown, meta: unknown): string | null {
  if (typeof codIbge !== 'string' || !/^\d{7}$/.test(codIbge)) return 'Código IBGE deve ter 7 dígitos.'
  if (typeof ano !== 'number' || !Number.isInteger(ano) || ano < ANO_MINIMO || ano > ANO_MAXIMO) {
    return `Ano deve estar entre ${ANO_MINIMO} e ${ANO_MAXIMO}.`
  }
  if (typeof meta !== 'number' || !Number.isFinite(meta) || meta <= 0 || meta > 100) {
    return 'Meta deve ser um número maior que 0 e até 100.'
  }
  return null
}

const paraMeta = (l: LinhaMeta): EntradaDeMeta => ({
  codIbge: l.cod_ibge,
  ano: l.ano,
  metaPercentual: Number(l.meta_percentual),
  atualizadaEm: l.atualizada_em.toISOString(),
})

metasRoutes.get('/metas', async (request, response) => {
  const ano = Number(request.query.ano ?? new Date().getFullYear())
  if (!Number.isInteger(ano) || ano < ANO_MINIMO || ano > ANO_MAXIMO) {
    falhar(response, 400, 'dados-invalidos', `Ano deve estar entre ${ANO_MINIMO} e ${ANO_MAXIMO}.`)
    return
  }
  const r = await pool.query<LinhaMeta>(
    `SELECT cod_ibge, ano, meta_percentual, atualizada_em FROM metas_municipais WHERE ano = $1 ORDER BY cod_ibge`,
    [ano],
  )
  response.json({ ano, padrao: META_PADRAO, metas: r.rows.map(paraMeta) })
})

metasRoutes.put('/metas/:codIbge/:ano', exigirAdministrador, async (request: Request, response) => {
  const ano = Number(request.params.ano)
  const meta = (request.body ?? {}).metaPercentual
  const erro = motivoInvalido(request.params.codIbge, ano, meta)
  if (erro) {
    falhar(response, 400, 'dados-invalidos', erro)
    return
  }
  const quem = request.conta as LinhaUsuario
  const r = await pool.query<LinhaMeta>(
    `INSERT INTO metas_municipais (cod_ibge, ano, meta_percentual, definida_por, atualizada_em)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (cod_ibge, ano)
     DO UPDATE SET meta_percentual = EXCLUDED.meta_percentual, definida_por = EXCLUDED.definida_por, atualizada_em = now()
     RETURNING cod_ibge, ano, meta_percentual, atualizada_em`,
    [request.params.codIbge, ano, meta, quem.id],
  )
  await registrarLog('meta.definida', request, { codIbge: request.params.codIbge, ano, metaPercentual: meta })
  response.json(paraMeta(r.rows[0]!))
})
