import { createHash } from 'node:crypto'

import { pool } from './db.js'
import { DOCUMENTOS_DA_NIRA, SKILL_DA_NIRA } from './niraConhecimento.js'

/**
 * Os dados da Nira no Postgres do HPVISION: carga inicial (idempotente) e leitura para o assistente.
 * A Nira lê o Skill Pack e a base de conhecimento DAQUI, não de constantes no código.
 */

const sha256 = (t: string) => createHash('sha256').update(t).digest('hex')

/** Divide o documento nas seções `## `: cada trecho leva o título da seção e o texto dela. */
export function dividirEmTrechos(texto: string): Array<{ secao: string | null; conteudo: string }> {
  const trechos: Array<{ secao: string | null; conteudo: string }> = []
  let secao: string | null = null
  let buffer: string[] = []
  const fechar = () => {
    const conteudo = buffer.join('\n').trim()
    if (conteudo) trechos.push({ secao, conteudo })
    buffer = []
  }
  for (const linha of texto.split('\n')) {
    if (/^##\s+/.test(linha)) {
      fechar()
      secao = linha.replace(/^##\s+/, '').trim()
    } else if (/^#\s+/.test(linha) && trechos.length === 0 && buffer.length === 0) {
      secao = secao ?? linha.replace(/^#\s+/, '').trim()
    } else buffer.push(linha)
  }
  fechar()
  return trechos
}

export async function semearDadosDaNira(): Promise<void> {
  const s = SKILL_DA_NIRA
  await pool.query(
    `INSERT INTO nira_skills (id, nome, versao, especialidade, idioma, situacao, revisado_em, texto)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (id) DO UPDATE SET nome=$2, versao=$3, especialidade=$4, idioma=$5, situacao=$6, revisado_em=$7, texto=$8, atualizado_em=now()`,
    [s.id, s.nome, s.versao, s.especialidade, s.idioma, s.situacao, s.revisadoEm, s.texto],
  )
  let trechosTotal = 0
  for (const d of DOCUMENTOS_DA_NIRA) {
    const checksum = sha256(d.texto)
    const atual = await pool.query<{ id: string; checksum: string }>(
      'SELECT id, checksum FROM nira_documentos WHERE chave = $1',
      [d.chave],
    )
    if (atual.rows[0]?.checksum === checksum) continue
    const ativo = d.situacao === 'approved'
    const gravado = await pool.query<{ id: string }>(
      `INSERT INTO nira_documentos (chave, titulo, fonte, url, tipo, idioma, vigencia, versao, checksum, situacao, revisado_por, papel, revisado_em, notas, licenca, ativo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (chave) DO UPDATE SET titulo=$2, fonte=$3, url=$4, tipo=$5, idioma=$6, vigencia=$7, versao=$8, checksum=$9, situacao=$10,
         revisado_por=$11, papel=$12, revisado_em=$13, notas=$14, licenca=$15, ativo=$16, atualizado_em=now()
       RETURNING id`,
      [d.chave, d.titulo, d.fonte, d.url || null, d.tipo, d.idioma, d.vigencia, d.versao, checksum, d.situacao, d.revisadoPor, d.papel, d.revisadoEm, d.notas, d.licenca, ativo],
    )
    const id = gravado.rows[0]!.id
    await pool.query('DELETE FROM nira_trechos WHERE documento_id = $1', [id])
    const trechos = dividirEmTrechos(d.texto)
    for (const [ordem, t] of trechos.entries()) {
      await pool.query('INSERT INTO nira_trechos (documento_id, ordem, secao, conteudo) VALUES ($1,$2,$3,$4)', [id, ordem, t.secao, t.conteudo])
    }
    trechosTotal += trechos.length
  }
  if (trechosTotal > 0) console.log(`[HPVISION] Nira: ${DOCUMENTOS_DA_NIRA.length} documentos e ${trechosTotal} trechos carregados no Postgres.`)
}

export interface TrechoDaNira {
  documento: string
  fonte: string
  secao: string | null
  conteudo: string
}

/** Os trechos aprovados que mais combinam com a pergunta (qualquer palavra, em português, ranqueado). Vazio quando nada combina. */
export async function buscarTrechosDaNira(pergunta: string, limite = 4): Promise<TrechoDaNira[]> {
  const termo = pergunta.trim().slice(0, 500)
  if (!termo) return []
  try {
    const r = await pool.query<{ documento: string; fonte: string; secao: string | null; conteudo: string }>(
      `SELECT d.titulo AS documento, d.fonte, t.secao, t.conteudo
         FROM nira_trechos t JOIN nira_documentos d ON d.id = t.documento_id
        WHERE d.ativo AND t.busca @@ replace(plainto_tsquery('portuguese', $1)::text, '&', '|')::tsquery
        ORDER BY ts_rank(t.busca, replace(plainto_tsquery('portuguese', $1)::text, '&', '|')::tsquery) DESC
        LIMIT $2`,
      [termo, limite],
    )
    return r.rows
  } catch (erro) {
    console.error('[nira] busca na base de conhecimento falhou', erro)
    return []
  }
}

/** Seções do Skill Pack que valem para toda conversa (a seção de formato não: o HPVISION tem o seu). */
export async function skillDaNira(): Promise<string | null> {
  try {
    const r = await pool.query<{ texto: string }>('SELECT texto FROM nira_skills WHERE id = $1', ['hpv'])
    const texto = r.rows[0]?.texto
    if (!texto) return null
    const secoes = texto.split(/^# /m).filter(Boolean)
    const uteis = secoes.filter((x) => /^(Limites clínicos|Emergências|Uso das fontes|Privacidade)/.test(x))
    return uteis.map((x) => `### ${x.trim()}`).join('\n\n')
  } catch {
    return null
  }
}
