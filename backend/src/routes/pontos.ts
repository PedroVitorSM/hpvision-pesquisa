import { Router, type Request } from 'express'

import { pool } from '../db.js'
import { registrarLog } from '../logs.js'
import { exigirContaAtiva, falhar, somenteLeituraParaVisualizador, type LinhaUsuario } from '../usuarios.js'

/**
 * Pontos de contato dos municípios (`/api/pontos-de-contato`).
 *
 * Guarda só contato profissional (nome, cargo, telefone, e-mail) de quem atende a vacinação no
 * município. Qualquer conta ativa lê e registra; o log guarda quem fez.
 */
export const pontosRoutes = Router()

pontosRoutes.use('/pontos-de-contato', exigirContaAtiva, somenteLeituraParaVisualizador)

const TEXTO_MAXIMO = 120

export interface EntradaDePonto {
  nome?: unknown
  cargo?: unknown
  telefone?: unknown
  email?: unknown
}

interface LinhaPonto {
  id: string
  cod_ibge: string
  nome: string
  cargo: string | null
  telefone: string | null
  email: string | null
  atualizado_em: Date
  removido_em: Date | null
}

const COLUNAS = 'id, cod_ibge, nome, cargo, telefone, email, atualizado_em, removido_em'

const paraPonto = (l: LinhaPonto) => ({
  id: l.id,
  codIbge: l.cod_ibge,
  nome: l.nome,
  cargo: l.cargo,
  telefone: l.telefone,
  email: l.email,
  atualizadoEm: l.atualizado_em.toISOString(),
  removido: l.removido_em !== null,
})

const aparado = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** Devolve o motivo do erro, ou null. Telefone: 8 a 15 dígitos, com +, espaço, parênteses e hífen. */
export function motivoInvalidoDePonto(c: EntradaDePonto): string | null {
  const nome = aparado(c.nome)
  if (!nome || nome.length > TEXTO_MAXIMO) return `Nome é obrigatório, com até ${TEXTO_MAXIMO} caracteres.`
  for (const campo of ['cargo', 'email'] as const) {
    const v = c[campo]
    if (v != null && (typeof v !== 'string' || v.length > TEXTO_MAXIMO)) {
      return `${campo} deve ter até ${TEXTO_MAXIMO} caracteres.`
    }
  }
  const email = aparado(c.email)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'E-mail inválido.'
  const telefone = aparado(c.telefone)
  if (telefone) {
    const digitos = telefone.replace(/\D/g, '').length
    if (!/^[+\d\s()-]+$/.test(telefone) || digitos < 8 || digitos > 15) return 'Telefone inválido (8 a 15 dígitos).'
  }
  if (!telefone && !email) return 'Informe ao menos telefone ou e-mail.'
  return null
}

const codigoValido = (v: unknown): v is string => typeof v === 'string' && /^\d{7}$/.test(v)
const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v)
const quem = (request: Request) => (request.conta as LinhaUsuario).id

pontosRoutes.get('/pontos-de-contato', async (request, response) => {
  const cod = request.query.cod
  if (!codigoValido(cod)) return void falhar(response, 400, 'dados-invalidos', 'Informe cod com 7 dígitos.')
  const r = await pool.query<LinhaPonto>(
    `SELECT ${COLUNAS} FROM pontos_de_contato WHERE cod_ibge = $1 AND removido_em IS NULL ORDER BY nome`,
    [cod],
  )
  response.json({ pontos: r.rows.map(paraPonto) })
})

pontosRoutes.post('/pontos-de-contato', async (request: Request, response) => {
  const corpo = (request.body ?? {}) as EntradaDePonto & { codIbge?: unknown }
  if (!codigoValido(corpo.codIbge)) return void falhar(response, 400, 'dados-invalidos', 'Código IBGE deve ter 7 dígitos.')
  const erro = motivoInvalidoDePonto(corpo)
  if (erro) return void falhar(response, 400, 'dados-invalidos', erro)
  const r = await pool.query<LinhaPonto>(
    `INSERT INTO pontos_de_contato (cod_ibge, nome, cargo, telefone, email, registrado_por)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUNAS}`,
    [corpo.codIbge, aparado(corpo.nome), aparado(corpo.cargo), aparado(corpo.telefone), aparado(corpo.email), quem(request)],
  )
  await registrarLog('ponto_contato.criado', request, { codIbge: corpo.codIbge })
  response.status(201).json(paraPonto(r.rows[0]!))
})

pontosRoutes.put('/pontos-de-contato/:id', async (request: Request, response) => {
  const id = String(request.params.id)
  if (!uuid(id)) return void falhar(response, 400, 'dados-invalidos', 'Identificador inválido.')
  const corpo = (request.body ?? {}) as EntradaDePonto
  const erro = motivoInvalidoDePonto(corpo)
  if (erro) return void falhar(response, 400, 'dados-invalidos', erro)
  const r = await pool.query<LinhaPonto>(
    `UPDATE pontos_de_contato SET nome = $2, cargo = $3, telefone = $4, email = $5,
            registrado_por = $6, atualizado_em = now()
      WHERE id = $1 AND removido_em IS NULL RETURNING ${COLUNAS}`,
    [id, aparado(corpo.nome), aparado(corpo.cargo), aparado(corpo.telefone), aparado(corpo.email), quem(request)],
  )
  if (!r.rows[0]) return void falhar(response, 404, 'nao-encontrado', 'Contato não encontrado.')
  await registrarLog('ponto_contato.atualizado', request, { id })
  response.json(paraPonto(r.rows[0]))
})

pontosRoutes.delete('/pontos-de-contato/:id', async (request: Request, response) => {
  const id = String(request.params.id)
  if (!uuid(id)) return void falhar(response, 400, 'dados-invalidos', 'Identificador inválido.')
  const r = await pool.query(
    `UPDATE pontos_de_contato SET removido_em = now(), atualizado_em = now() WHERE id = $1 AND removido_em IS NULL`,
    [id],
  )
  if (!r.rowCount) return void falhar(response, 404, 'nao-encontrado', 'Contato não encontrado.')
  await registrarLog('ponto_contato.removido', request, { id })
  response.status(204).end()
})
