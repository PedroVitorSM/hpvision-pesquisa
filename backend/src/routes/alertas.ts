import { Router, type Request } from 'express'

import { dataIsoValida } from '../datas.js'
import { pool } from '../db.js'
import { registrarLog } from '../logs.js'
import { exigirAdministrador, exigirContaAtiva, falhar, somenteLeituraParaVisualizador, textoOpcional, type LinhaUsuario } from '../usuarios.js'

/**
 * Alertas e notificações — `/api/alertas`, `/api/notificacoes`.
 *
 * O alerta é do sistema; a LEITURA é de cada pessoa. Marcar como lido grava em
 * `alertas_lidos` por usuário — sem isso, a primeira pessoa a abrir apagaria o
 * "não lido" de todo mundo. Reconhecer e resolver, ao contrário, são decisões
 * sobre o alerta e valem para todos.
 *
 * A tabela só recebe alerta criado de verdade (por quem administra). Nenhum é
 * semeado: alerta de fixture ensina a pessoa a ignorar a tela.
 */
export const alertasRoutes = Router()

alertasRoutes.use(['/alertas', '/notificacoes'], exigirContaAtiva)

const SEVERIDADES = ['informativo', 'atencao', 'elevado', 'critico'] as const
const SITUACOES = ['aberto', 'reconhecido', 'resolvido'] as const

interface LinhaAlerta {
  id: string
  severidade: string
  titulo: string
  descricao: string | null
  municipio_id: string | null
  municipio_nome: string | null
  situacao: string
  criado_em: Date
  lido: boolean
  fonte: string | null
  indicador: string | null
  valor: string | null
  /** `::text` no SELECT: 'AAAA-MM-DD' sem passar por fuso. */
  referencia_em: string | null
}

const SELECT_ALERTA = `
  SELECT a.id, a.severidade, a.titulo, a.descricao, a.municipio_id, a.municipio_nome,
         a.situacao, a.criado_em, (l.alerta_id IS NOT NULL) AS lido,
         a.fonte, a.indicador, a.valor, a.referencia_em::text AS referencia_em
    FROM alertas a
    LEFT JOIN alertas_lidos l ON l.alerta_id = a.id AND l.usuario_id = $1`

/** O `Alert` do frontend (`frontend/src/types/domain.ts`). */
function paraAlerta(a: LinhaAlerta) {
  return {
    id: a.id,
    title: a.titulo,
    description: a.descricao ?? '',
    severity: (SEVERIDADES as readonly string[]).includes(a.severidade) ? a.severidade : 'informativo',
    municipalityId: a.municipio_id,
    municipalityLabel: a.municipio_nome,
    createdAt: a.criado_em.toISOString(),
    read: a.lido,
    resolved: a.situacao === 'resolvido',
    source: a.fonte,
    indicator: a.indicador,
    value: a.valor,
    referenceDate: a.referencia_em,
  }
}

/** 'AAAA-MM-DD' válido ou null: o resto é descartado, não vira erro de banco. */
function dataOpcional(v: unknown): string | null {
  return dataIsoValida(v) ? v : null
}

const eu = (request: Request) => request.conta as LinhaUsuario
const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v)

async function alertaDe(id: string, usuarioId: string): Promise<LinhaAlerta | null> {
  if (!uuid(id)) return null
  const r = await pool.query<LinhaAlerta>(`${SELECT_ALERTA} WHERE a.id = $2`, [usuarioId, id])
  return r.rows[0] ?? null
}

alertasRoutes.get('/alertas', async (request, response) => {
  const r = await pool.query<LinhaAlerta>(`${SELECT_ALERTA} ORDER BY a.criado_em DESC LIMIT 500`, [eu(request).id])
  response.json(r.rows.map(paraAlerta))
})

/** O sino do cabeçalho: os alertas ainda não resolvidos, com a leitura desta pessoa. */
alertasRoutes.get('/notificacoes', async (request, response) => {
  const r = await pool.query<LinhaAlerta>(
    `${SELECT_ALERTA} WHERE a.situacao <> 'resolvido' ORDER BY a.criado_em DESC LIMIT 50`,
    [eu(request).id],
  )
  response.json(
    r.rows.map((a) => ({
      id: a.id,
      title: a.titulo,
      context: a.municipio_nome ?? a.descricao ?? '',
      createdAt: a.criado_em.toISOString(),
      read: a.lido,
      href: '/alertas',
    })),
  )
})

alertasRoutes.post('/alertas/lidos', async (request, response) => {
  await pool.query(
    `INSERT INTO alertas_lidos (alerta_id, usuario_id)
     SELECT id, $1 FROM alertas
     ON CONFLICT (alerta_id, usuario_id) DO NOTHING`,
    [eu(request).id],
  )
  response.json({ ok: true })
})

alertasRoutes.post('/alertas/:id/lido', async (request, response) => {
  const alerta = await alertaDe(request.params.id, eu(request).id)
  if (!alerta) {
    falhar(response, 404, 'nao-encontrado', 'Alerta não encontrado.')
    return
  }
  await pool.query(
    `INSERT INTO alertas_lidos (alerta_id, usuario_id) VALUES ($1, $2)
     ON CONFLICT (alerta_id, usuario_id) DO NOTHING`,
    [alerta.id, eu(request).id],
  )
  response.json({ ok: true })
})

/** Reconhecer, resolver ou reabrir — decisão sobre o alerta, registrada com autor. */
alertasRoutes.patch('/alertas/:id', somenteLeituraParaVisualizador, async (request, response) => {
  const { situacao } = (request.body ?? {}) as { situacao?: unknown }
  if (typeof situacao !== 'string' || !(SITUACOES as readonly string[]).includes(situacao)) {
    falhar(response, 400, 'dados-invalidos', 'Situação deve ser aberto, reconhecido ou resolvido.')
    return
  }
  const usuarioId = eu(request).id
  const alerta = await alertaDe(String(request.params.id), usuarioId)
  if (!alerta) {
    falhar(response, 404, 'nao-encontrado', 'Alerta não encontrado.')
    return
  }
  await pool.query(
    `UPDATE alertas SET situacao = $1,
        reconhecido_por = CASE WHEN $1 = 'reconhecido' THEN $2::uuid ELSE reconhecido_por END,
        reconhecido_em  = CASE WHEN $1 = 'reconhecido' THEN now() ELSE reconhecido_em END,
        resolvido_por   = CASE WHEN $1 = 'resolvido' THEN $2::uuid ELSE NULL END,
        resolvido_em    = CASE WHEN $1 = 'resolvido' THEN now() ELSE NULL END
      WHERE id = $3`,
    [situacao, usuarioId, alerta.id],
  )
  await registrarLog(`alerta.${situacao}`, request, { alerta: alerta.id })
  response.json(paraAlerta((await alertaDe(alerta.id, usuarioId))!))
})

/** Criar alerta é da administração. */
alertasRoutes.post('/alertas', exigirAdministrador, async (request, response) => {
  const dados = (request.body ?? {}) as Record<string, unknown>
  const titulo = textoOpcional(dados.titulo, 200)
  const severidade = typeof dados.severidade === 'string' ? dados.severidade : 'informativo'
  if (!titulo || !(SEVERIDADES as readonly string[]).includes(severidade)) {
    falhar(response, 400, 'dados-invalidos', 'Informe título e uma severidade válida.')
    return
  }
  const r = await pool.query<{ id: string }>(
    `INSERT INTO alertas (severidade, titulo, descricao, municipio_id, municipio_nome, fonte, indicador, valor, referencia_em)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      severidade,
      titulo,
      textoOpcional(dados.descricao, 2000),
      textoOpcional(dados.municipioId, 7),
      textoOpcional(dados.municipioNome, 120),
      textoOpcional(dados.fonte, 80),
      textoOpcional(dados.indicador, 120),
      textoOpcional(dados.valor, 40),
      dataOpcional(dados.referenciaEm),
    ],
  )
  await registrarLog('alerta.criado', request, { alerta: r.rows[0]!.id })
  response.status(201).json(paraAlerta((await alertaDe(r.rows[0]!.id, eu(request).id))!))
})
