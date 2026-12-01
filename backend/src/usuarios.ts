import type { NextFunction, Request, Response } from 'express'

import { assinarToken } from './auth.js'
import { pool, PAPEIS_DO_SISTEMA } from './db.js'

/**
 * A conta, do jeito que as rotas precisam dela.
 *
 * Quatro rotas devolvem o mesmo `User` (login, `/me`, troca de e-mail e a
 * administração). A tradução das colunas para o formato do frontend mora
 * aqui, uma vez — montada em cada rota, cedo ou tarde uma delas esqueceria o
 * avatar e a tela piscaria sem foto depois de salvar o perfil.
 */

export type Papel = (typeof PAPEIS_DO_SISTEMA)[number]

/** Espelha `User['status']` do frontend — as duas listas precisam ser idênticas. */
export const SITUACOES_VALIDAS = ['ativo', 'pendente', 'inativo', 'bloqueado'] as const
export type Situacao = (typeof SITUACOES_VALIDAS)[number]

export const SENHA_MINIMA = 8

export interface LinhaUsuario {
  id: string
  email: string
  nome: string
  instituicao: string | null
  papel: Papel
  situacao: Situacao
  senha_hash: string
  criado_em: Date
  last_access_em: Date | null
  email_verificado_em: Date | null
  avatar: string | null
  logo_arquivo: string | null
  email_pendente: string | null
  /** Sessões emitidas antes deste instante não valem mais (troca/redefinição de senha). */
  sessao_valida_desde: Date | null
}

const COLUNAS = `id, email, nome, instituicao, papel, situacao, senha_hash, criado_em,
  last_access_em, email_verificado_em, avatar, logo_arquivo, email_pendente, sessao_valida_desde`

/** O `User` do frontend (`frontend/src/types/auth.ts`). */
export function paraUsuario(l: LinhaUsuario) {
  return {
    id: l.id,
    name: l.nome,
    email: l.email,
    institution: l.instituicao,
    role: l.papel,
    status: l.situacao,
    lastAccessAt: l.last_access_em?.toISOString() ?? null,
    avatar: l.avatar,
    // A logo é arquivo servido em `/uploads` — a coluna guarda só o nome.
    logo: l.logo_arquivo ? `/uploads/${l.logo_arquivo}` : null,
  }
}

export async function usuarioPorEmail(email: string): Promise<LinhaUsuario | null> {
  const r = await pool.query<LinhaUsuario>(
    `SELECT ${COLUNAS} FROM usuarios WHERE email = $1`,
    [normalizarEmail(email)],
  )
  return r.rows[0] ?? null
}

export async function usuarioPorId(id: string): Promise<LinhaUsuario | null> {
  // `id` inválido como uuid faria o Postgres lançar; conta inexistente é a resposta.
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const r = await pool.query<LinhaUsuario>(`SELECT ${COLUNAS} FROM usuarios WHERE id = $1`, [id])
  return r.rows[0] ?? null
}

/** A sessão que o frontend guarda: `{ token, user }`. */
export function sessao(l: LinhaUsuario) {
  return { token: assinarToken({ sub: l.id, email: l.email }), user: paraUsuario(l) }
}

/* ---------------------------------------------------------------- entrada */

export const normalizarEmail = (email: string) => email.trim().toLowerCase()

/** Formato mínimo de e-mail. A posse do endereço é provada pelo código, não por regex. */
export function emailValido(email: unknown): email is string {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 254
}

export function senhaValida(senha: unknown): senha is string {
  return typeof senha === 'string' && senha.length >= SENHA_MINIMA && senha.length <= 200
}

export function textoOpcional(v: unknown, maximo = 200): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t ? t.slice(0, maximo) : null
}

export const ehPapel = (v: unknown): v is Papel =>
  typeof v === 'string' && (PAPEIS_DO_SISTEMA as readonly string[]).includes(v)

export const ehSituacao = (v: unknown): v is Situacao =>
  typeof v === 'string' && (SITUACOES_VALIDAS as readonly string[]).includes(v)

/* ---------------------------------------------------------------- saída */

/**
 * Resposta de erro no formato que o frontend lê: `{ message, code }`.
 *
 * O `code` não é enfeite — a tela de login escolhe o texto e o destino por ele
 * (`email-nao-verificado` vai para `/verificar-email`, `dispositivo-nao-verificado`
 * para `/verificar-navegador`). Ver decisões/007 para o vocabulário.
 */
export function falhar(response: Response, status: number, code: string, message: string): void {
  response.status(status).json({ message, code })
}

/* ---------------------------------------------------------------- guardas */

declare module 'express-serve-static-core' {
  interface Request {
    /** A conta carregada do banco pelas guardas abaixo. */
    conta?: LinhaUsuario
  }
}

/**
 * Exige que a conta do token AINDA exista e esteja ativa.
 *
 * O JWT só prova que a conta existiu e estava ativa quando ele foi assinado. Sem
 * esta consulta, bloquear alguém pela administração não cortava nada por até 30
 * dias (achado 7 da auditoria). Uma consulta indexada por id, por requisição.
 */
export async function exigirContaAtiva(request: Request, response: Response, next: NextFunction): Promise<void> {
  const conta = request.usuario ? await usuarioPorId(request.usuario.sub) : null
  if (!conta || conta.situacao !== 'ativo') {
    falhar(response, 401, 'sessao-expirada', 'Sessão encerrada. Entre de novo.')
    return
  }
  // sessão emitida antes da última troca de senha: revogada (1 s de folga por arredondamento do `iat`)
  const emitidaEm = request.usuario?.iat
  if (conta.sessao_valida_desde && typeof emitidaEm === 'number' && emitidaEm * 1000 < conta.sessao_valida_desde.getTime() - 1000) {
    falhar(response, 401, 'sessao-expirada', 'Sessão encerrada. Entre de novo.')
    return
  }
  request.conta = conta
  next()
}

/** Só administrador ativo passa. Conferido no BANCO, nunca no token. */
export async function exigirAdministrador(request: Request, response: Response, next: NextFunction): Promise<void> {
  await exigirContaAtiva(request, response, () => {
    if (request.conta?.papel !== 'administrador') {
      falhar(response, 403, 'sem-permissao', 'Esta área é restrita à administração.')
      return
    }
    next()
  })
}

/**
 * O questionário do cadastro, reduzido ao necessário: no máximo 20 respostas,
 * chaves curtas e valores simples (texto curto, número, verdadeiro/falso ou uma
 * lista de textos curtos). Qualquer outra coisa que o navegador mande é
 * descartada — o servidor não guarda o que não pediu.
 */
export function limparQuestionario(valor: unknown): Record<string, string | number | boolean | string[]> | null {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null
  const saida: Record<string, string | number | boolean | string[]> = {}
  for (const [chave, bruto] of Object.entries(valor as Record<string, unknown>).slice(0, 20)) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(chave)) continue
    if (typeof bruto === 'string') saida[chave] = bruto.slice(0, 200)
    else if (typeof bruto === 'number' && Number.isFinite(bruto)) saida[chave] = bruto
    else if (typeof bruto === 'boolean') saida[chave] = bruto
    else if (Array.isArray(bruto)) {
      saida[chave] = bruto.filter((x): x is string => typeof x === 'string').slice(0, 10).map((x) => x.slice(0, 80))
    }
  }
  return Object.keys(saida).length ? saida : null
}

/** Papéis que alteram dados do campo; `visualizador` só lê. */
const PAPEIS_QUE_ESCREVEM = new Set(['administrador', 'pesquisador', 'analista'])

/** Guarda de escrita: depois de `exigirContaAtiva`, recusa `visualizador` em POST/PUT/PATCH/DELETE. */
export function somenteLeituraParaVisualizador(request: Request, response: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return next()
  if (!PAPEIS_QUE_ESCREVEM.has(request.conta?.papel ?? '')) {
    falhar(response, 403, 'sem-permissao', 'Seu perfil é de leitura: não pode alterar estes dados.')
    return
  }
  next()
}
