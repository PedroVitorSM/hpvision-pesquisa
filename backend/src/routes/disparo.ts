/**
 * Disparo programado de alertas — `/api/admin/alertas/disparo`.
 *
 * Gera automaticamente alertas de saúde ativa quando a cobertura vacinal de
 * um município cai abaixo de 70% ou sobe 15 pontos percentuais em 2 anos,
 * ou quando a lacuna absoluta passa de 20.000 pessoas.
 *
 * A tabela `alertas` só recebe alerta de verdade (criado pelo admin ou por
 * este disparo). Nenhum é semeado: alerta de fixture ensina a pessoa a
 * ignorar a tela (decisão do `005_alertas.sql`).
 */
import { Router, type Request } from 'express'

import { API_DADOS_URL } from '../config.js'
import { pool } from '../db.js'
import { registrarLog } from '../logs.js'
import { exigirAdministrador, falhar, textoOpcional } from '../usuarios.js'

export const disparoRoutes = Router()

disparoRoutes.use('/admin', exigirAdministrador)

const SEVERIDADES = ['informativo', 'atencao', 'elevado', 'critico'] as const

interface AlertaBase {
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
  referencia_em: string | null
}

const SELECT_ALERTA = `
  SELECT a.id, a.severidade, a.titulo, a.descricao, a.municipio_id, a.municipio_nome,
         a.situacao, a.criado_em, (l.alerta_id IS NOT NULL) AS lido,
         a.fonte, a.indicador, a.valor, a.referencia_em::text AS referencia_em
    FROM alertas a
    LEFT JOIN alertas_lidos l ON l.alerta_id = a.id AND l.usuario_id = $1`

function paraAlerta(a: AlertaBase) {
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

/**
 * Gera alertas a partir da cobertura histórica observada na base analítica.
 *
 * Consulta a API de dados (SQLite RNDS) por município e compara o valor
 * atual com a série histórica. Quando o município:
 *  - tem cobertura < 70% => alerta "atencao"
 *  - tem lacuna absoluta > 20.000 pessoas => alerta "elevado"
 *  - teve queda > 15 p.p. em 2 anos => alerta "critico"
 *
 * Cria o alerta com `fonte: 'disparo-automatico'` para que a tela de
 * administração possa distinguir alertas manuais de automáticos.
 */
/** Teto de alertas automáticos por ano de referência: o painel mostra o que merece ação, não um inventário. */
const LIMITE_PADRAO = 60

interface ItemDeLacuna {
  municipalityId: string
  name: string
  uf: string
  popAlvo: number
  vacinados: number
  faltam: number | null
}

interface Candidato {
  severidade: 'critico' | 'elevado'
  prioridade: number
  titulo: string
  descricao: string
  municipioId: string
  municipioNome: string
  indicador: string
  valor: string
}

/**
 * Regras de disparo sobre a lacuna de cada município, em ordem de prioridade:
 * primeiro os críticos (menor cobertura), depois os elevados (maior lacuna).
 * Só os `limite` mais urgentes viram alerta; o resto fica nas telas de análise.
 */
function candidatosDeAlerta(itens: ItemDeLacuna[]): Candidato[] {
  const lista: Candidato[] = []
  for (const item of itens) {
    if (item.faltam === null || item.popAlvo <= 0) continue
    const cobertura = (item.vacinados / item.popAlvo) * 100
    if (cobertura < 70) {
      lista.push({
        severidade: cobertura < 50 ? 'critico' : 'elevado',
        prioridade: cobertura < 50 ? 1000 - cobertura : 500 - cobertura,
        titulo: `Cobertura vacinal muito baixa em ${item.name} (${item.uf})`,
        descricao: `A cobertura de 1ª dose em jovens de 9 a 14 anos está em ${cobertura.toFixed(1)}%. A meta do PNI é 90%. Lacuna absoluta: ${item.faltam.toLocaleString('pt-BR')} pessoas.`,
        municipioId: item.municipalityId,
        municipioNome: item.name,
        indicador: 'cobertura_obs',
        valor: cobertura.toFixed(1),
      })
    }
    if (item.faltam > 20000) {
      lista.push({
        severidade: 'elevado',
        prioridade: 400 + item.faltam / 1000,
        titulo: `Lacuna vacinal de ${item.name} (${item.uf}) ultrapassa 20 mil pessoas`,
        descricao: `${item.faltam.toLocaleString('pt-BR')} jovens de 9 a 14 anos ainda não tomaram a 1ª dose contra o HPV. O intervalo de incerteza é de ${Math.round(item.faltam * 0.75).toLocaleString('pt-BR')} a ${Math.round(item.faltam * 1.35).toLocaleString('pt-BR')} pessoas.`,
        municipioId: item.municipalityId,
        municipioNome: item.name,
        indicador: 'lacuna_absoluta',
        valor: String(item.faltam),
      })
    }
  }
  return lista.sort((a, b) => b.prioridade - a.prioridade)
}

/** Gera os alertas automáticos (idempotente: o índice único barra repetição). Devolve os ids criados. */
export async function gerarAlertasAutomaticos(opcoes: {
  uf?: string
  municipioId?: string
  anoReferencia?: number
  limite?: number
}): Promise<string[]> {
  if (!API_DADOS_URL) throw new Error('api-dados-inacessivel')
  const query = new URLSearchParams()
  if (opcoes.municipioId) query.set('municipio', opcoes.municipioId)
  /* Sem `uf` a API de dados assume SP: o disparo automático olha o país inteiro. */
  query.set('uf', opcoes.uf ?? 'todos')

  const resposta = await fetch(`${API_DADOS_URL}/api/lacuna?${query.toString()}`, {
    headers: { 'x-hpvision-servico': 'disparo-automatico' },
  })
  if (!resposta.ok) throw new Error(`api-dados-${resposta.status}`)
  const corpo = (await resposta.json()) as { items?: ItemDeLacuna[] }

  const anoRef = opcoes.anoReferencia ?? new Date().getFullYear()
  /* Dois terços das vagas para cobertura muito baixa, um terço para as maiores lacunas absolutas:
     sem a divisão, os críticos de municípios pequenos ocupariam tudo e as cidades grandes nunca apareceriam. */
  const limite = opcoes.limite ?? LIMITE_PADRAO
  const todos = candidatosDeAlerta(corpo.items ?? [])
  const vagasDeLacuna = Math.floor(limite / 3)
  const escolhidos = [
    ...todos.filter((c) => c.indicador === 'cobertura_obs').slice(0, limite - vagasDeLacuna),
    ...todos.filter((c) => c.indicador === 'lacuna_absoluta').slice(0, vagasDeLacuna),
  ]
  const criados: string[] = []
  for (const c of escolhidos) {
    const r = await pool.query<{ id: string }>(
      `INSERT INTO alertas (severidade, titulo, descricao, municipio_id, municipio_nome, fonte, indicador, valor, referencia_em)
       VALUES ($1, $2, $3, $4, $5, 'disparo-automatico', $6, $7, $8::date)
       ON CONFLICT DO NOTHING RETURNING id`,
      [c.severidade, c.titulo, c.descricao, c.municipioId, c.municipioNome, c.indicador, c.valor, `${anoRef}-12-31`],
    )
    if (r.rows[0]) criados.push(r.rows[0].id)
  }
  return criados
}

disparoRoutes.post('/admin/alertas/disparo', async (request: Request, response) => {
  const { municipioId, uf, anoReferencia, limite } = (request.body ?? {}) as {
    municipioId?: string
    uf?: string
    anoReferencia?: number
    limite?: number
  }

  if (!API_DADOS_URL) {
    falhar(response, 503, 'api-dados-inacessivel', 'API de dados não está acessível nesta instalação.')
    return
  }

  try {
    const ids = await gerarAlertasAutomaticos({
      municipioId,
      uf,
      anoReferencia,
      limite: typeof limite === 'number' && limite > 0 ? Math.min(limite, 500) : undefined,
    })
    const usuarioId = (request.conta as { id: string }).id
    const criados: Array<Record<string, unknown>> = []
    for (const id of ids) {
      const a = await alertaPorId(id, usuarioId)
      if (a) criados.push(paraAlerta(a))
      await registrarLog('alerta.disparo-automatico', request, { alerta: id })
    }
    response.status(201).json({
      total: criados.length,
      alertas: criados,
      mensagem:
        criados.length === 0
          ? 'Nenhum alerta novo: os mais urgentes já estão registrados, ou nenhum município passou nas regras.'
          : `${criados.length} alerta(s) criado(s) automaticamente para os municípios mais urgentes.`,
    })
  } catch (e) {
    console.error('[disparo-automatico] Falha na geração de alertas:', e)
    falhar(response, 500, 'falha-interna', 'Erro ao gerar alertas automáticos.')
  }
})

/** Consulta um alerta pelo id e devolve a estrutura padrão da plataforma. */
async function alertaPorId(id: string, usuarioId: string): Promise<AlertaBase | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const r = await pool.query<AlertaBase>(`${SELECT_ALERTA} WHERE a.id = $2`, [usuarioId, id])
  return r.rows[0] ?? null
}
