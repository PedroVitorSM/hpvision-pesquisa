import { Router, type Request } from 'express'

import { dataIsoValida } from '../datas.js'
import { pool } from '../db.js'
import { registrarLog } from '../logs.js'
import { exigirContaAtiva, falhar, somenteLeituraParaVisualizador, type LinhaUsuario } from '../usuarios.js'

/**
 * Ações de busca ativa em campo — `/api/acoes`.
 *
 * Só contagens por município (abordados, encaminhados, motivos de não vacinar). Nenhum dado de
 * pessoa entra aqui, e o servidor recusa o que não for número. O id vem do app, então reenviar
 * uma ação feita offline não duplica.
 */
export const acoesRoutes = Router()

acoesRoutes.use('/acoes', exigirContaAtiva, somenteLeituraParaVisualizador)

export const TIPOS = ['visita_domiciliar', 'escola', 'mutirao', 'ligacao'] as const
export const MOTIVOS = ['medo_efeitos', 'desinformacao', 'nao_sabia', 'sem_tempo_transporte', 'responsavel_ausente', 'ja_vacinado', 'outro'] as const
const OBSERVACAO_MAXIMA = 500

export interface EntradaDeAcao {
  id?: unknown
  codIbge?: unknown
  tipo?: unknown
  feitaEm?: unknown
  abordados?: unknown
  encaminhados?: unknown
  motivos?: unknown
  observacao?: unknown
  biometria?: unknown
  /** 'biometria' ou 'senha'; ausente = sem confirmação. */
  confirmacao?: unknown
}

export interface LinhaAcao {
  id: string
  cod_ibge: string
  tipo: string
  feita_em: string
  abordados: number
  encaminhados: number
  motivos: Record<string, number>
  observacao: string | null
  confirmada_por_biometria: boolean
  confirmacao: string | null
  atualizado_em: Date
  removido_em: Date | null
}

export const COLUNAS_ACAO = `id, cod_ibge, tipo, feita_em::text AS feita_em, abordados, encaminhados, motivos,
  observacao, confirmada_por_biometria, confirmacao, atualizado_em, removido_em`

export const paraAcao = (l: LinhaAcao) => ({
  id: l.id,
  codIbge: l.cod_ibge,
  tipo: l.tipo,
  feitaEm: l.feita_em,
  abordados: l.abordados,
  encaminhados: l.encaminhados,
  motivos: l.motivos,
  observacao: l.observacao,
  biometria: l.confirmada_por_biometria,
  confirmacao: l.confirmacao,
  atualizadoEm: l.atualizado_em.toISOString(),
  removido: l.removido_em !== null,
})

const inteiro = (v: unknown, max = 10_000): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max

/** Devolve o motivo do erro, ou null. */
export function motivoInvalidoDeAcao(a: EntradaDeAcao, hoje = new Date()): string | null {
  if (typeof a.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(a.id)) return 'Identificador inválido.'
  if (typeof a.codIbge !== 'string' || !/^\d{7}$/.test(a.codIbge)) return 'Código IBGE deve ter 7 dígitos.'
  if (typeof a.tipo !== 'string' || !(TIPOS as readonly string[]).includes(a.tipo)) return `Tipo deve ser ${TIPOS.join(', ')}.`
  if (!dataIsoValida(a.feitaEm)) {
    return 'Data deve ser AAAA-MM-DD.'
  }
  if (Date.parse(a.feitaEm) > hoje.getTime() + 24 * 3600 * 1000) return 'A data não pode ser futura.'
  if (!inteiro(a.abordados) || !inteiro(a.encaminhados)) return 'Abordados e encaminhados devem ser números inteiros de 0 a 10000.'
  if (a.encaminhados > a.abordados) return 'Encaminhados não pode passar de abordados.'
  const motivos = a.motivos ?? {}
  if (typeof motivos !== 'object' || motivos === null || Array.isArray(motivos)) return 'Motivos deve ser um objeto.'
  let soma = 0
  for (const [chave, valor] of Object.entries(motivos)) {
    if (!(MOTIVOS as readonly string[]).includes(chave)) return `Motivo desconhecido: ${chave}.`
    if (!inteiro(valor)) return 'Cada motivo deve ser um número inteiro.'
    soma += valor
  }
  if (soma > a.abordados) return 'A soma dos motivos não pode passar de abordados.'
  if (a.confirmacao != null && a.confirmacao !== 'biometria' && a.confirmacao !== 'senha') return "Confirmação deve ser 'biometria' ou 'senha'."
  if (a.observacao != null && (typeof a.observacao !== 'string' || a.observacao.length > OBSERVACAO_MAXIMA)) {
    return `Observação deve ter até ${OBSERVACAO_MAXIMA} caracteres.`
  }
  return null
}

acoesRoutes.post('/acoes', async (request: Request, response) => {
  const corpo = (request.body ?? {}) as EntradaDeAcao
  const erro = motivoInvalidoDeAcao(corpo)
  if (erro) return void falhar(response, 400, 'dados-invalidos', erro)
  const observacao = typeof corpo.observacao === 'string' ? corpo.observacao.trim() || null : null
  /* Versões antigas do app mandam só `biometria: true`. */
  const confirmacao = (corpo.confirmacao as string | null | undefined) ?? (corpo.biometria === true ? 'biometria' : null)
  await pool.query(
    `INSERT INTO acoes_de_campo (id, cod_ibge, tipo, feita_em, abordados, encaminhados, motivos, observacao, confirmada_por_biometria, confirmacao, registrado_por)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11)
     ON CONFLICT (id) DO NOTHING`,
    [corpo.id, corpo.codIbge, corpo.tipo, corpo.feitaEm, corpo.abordados, corpo.encaminhados, JSON.stringify(corpo.motivos ?? {}), observacao, confirmacao === 'biometria', confirmacao, (request.conta as LinhaUsuario).id],
  )
  const r = await pool.query<LinhaAcao>(`SELECT ${COLUNAS_ACAO} FROM acoes_de_campo WHERE id = $1`, [corpo.id])
  await registrarLog('acao_campo.registrada', request, { codIbge: corpo.codIbge, tipo: corpo.tipo })
  response.status(201).json(paraAcao(r.rows[0]!))
})

acoesRoutes.delete('/acoes/:id', async (request: Request, response) => {
  const id = String(request.params.id)
  if (!/^[0-9a-f-]{36}$/i.test(id)) return void falhar(response, 400, 'dados-invalidos', 'Identificador inválido.')
  /* Só quem registrou apaga a própria ação. */
  const r = await pool.query(
    `UPDATE acoes_de_campo SET removido_em = now(), atualizado_em = now()
      WHERE id = $1 AND registrado_por = $2 AND removido_em IS NULL`,
    [id, (request.conta as LinhaUsuario).id],
  )
  if (!r.rowCount) return void falhar(response, 404, 'nao-encontrado', 'Ação não encontrada ou de outra pessoa.')
  response.status(204).end()
})

/**
 * Totais por motivo: o que as famílias dizem. Sem `cod`, o sistema todo; com `cod`, um município.
 * É o dado que não existe em nenhum outro sistema de vacinação.
 */
acoesRoutes.get('/acoes/resumo', async (request, response) => {
  const cod = request.query.cod
  if (cod !== undefined && !(typeof cod === 'string' && /^\d{7}$/.test(cod))) {
    return void falhar(response, 400, 'dados-invalidos', 'cod deve ter 7 dígitos.')
  }
  const r = await pool.query<{ acoes: string; abordados: string; encaminhados: string; motivos: Record<string, string> }>(
    `SELECT count(*) AS acoes, COALESCE(sum(abordados), 0) AS abordados, COALESCE(sum(encaminhados), 0) AS encaminhados,
            COALESCE((SELECT jsonb_object_agg(k, s) FROM (
               SELECT m.key AS k, sum(m.value::int) AS s
                 FROM acoes_de_campo a2, jsonb_each_text(a2.motivos) m
                WHERE a2.removido_em IS NULL AND ($1::text IS NULL OR a2.cod_ibge = $1)
                GROUP BY m.key) t), '{}'::jsonb) AS motivos
       FROM acoes_de_campo WHERE removido_em IS NULL AND ($1::text IS NULL OR cod_ibge = $1)`,
    [cod ?? null],
  )
  const l = r.rows[0]!
  response.json({
    acoes: Number(l.acoes),
    abordados: Number(l.abordados),
    encaminhados: Number(l.encaminhados),
    motivos: Object.fromEntries(Object.entries(l.motivos).map(([k, v]) => [k, Number(v)])),
  })
})

/**
 * O painel da página "Campo" do site: totais, por município, por mês, por tipo e como as ações foram
 * confirmadas. O site cruza `porMunicipio` com a cobertura nacional (a lacuna) para comparar o que as
 * famílias dizem em campo com o que os registros oficiais mostram.
 */
acoesRoutes.get('/acoes/painel', async (_request, response) => {
  const motivosDe = (filtro: string) => `COALESCE((SELECT jsonb_object_agg(k, s) FROM (
      SELECT m.key AS k, sum(m.value::int) AS s FROM acoes_de_campo b, jsonb_each_text(b.motivos) m
       WHERE b.removido_em IS NULL ${filtro} GROUP BY m.key) t), '{}'::jsonb)`
  const [total, municipios, meses, tipos, confirmacoes] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS acoes, COALESCE(sum(abordados), 0)::int AS abordados, COALESCE(sum(encaminhados), 0)::int AS encaminhados,
              ${motivosDe('')} AS motivos
         FROM acoes_de_campo WHERE removido_em IS NULL`,
    ),
    pool.query(
      `SELECT a.cod_ibge AS "codIbge", count(*)::int AS acoes, sum(a.abordados)::int AS abordados,
              sum(a.encaminhados)::int AS encaminhados, max(a.feita_em)::text AS ultima,
              ${motivosDe('AND b.cod_ibge = a.cod_ibge')} AS motivos
         FROM acoes_de_campo a WHERE a.removido_em IS NULL
        GROUP BY a.cod_ibge ORDER BY sum(a.abordados) DESC LIMIT 1000`,
    ),
    pool.query(
      `SELECT to_char(feita_em, 'YYYY-MM') AS mes, count(*)::int AS acoes, sum(abordados)::int AS abordados, sum(encaminhados)::int AS encaminhados
         FROM acoes_de_campo WHERE removido_em IS NULL GROUP BY 1 ORDER BY 1`,
    ),
    pool.query(
      `SELECT tipo, count(*)::int AS acoes, sum(abordados)::int AS abordados, sum(encaminhados)::int AS encaminhados
         FROM acoes_de_campo WHERE removido_em IS NULL GROUP BY tipo ORDER BY tipo`,
    ),
    pool.query(
      `SELECT COALESCE(confirmacao, 'nenhuma') AS como, count(*)::int AS acoes
         FROM acoes_de_campo WHERE removido_em IS NULL GROUP BY 1`,
    ),
  ])
  response.json({
    total: total.rows[0],
    porMunicipio: municipios.rows,
    porMes: meses.rows,
    porTipo: tipos.rows,
    confirmacoes: Object.fromEntries(confirmacoes.rows.map((r) => [r.como, r.acoes])),
  })
})
