import type { NextFunction, Request, Response } from 'express'

import jwt, { type SignOptions } from 'jsonwebtoken'

import { EM_PRODUCAO, JWT_EXPIRES_IN, JWT_SECRET } from './config.js'

export interface TokenPayload {
  /** Id do usuário (uuid) dono da sessão. */
  sub: string
  email: string
  /** Emitido pelo jsonwebtoken ao assinar (segundos). */
  iat?: number
  /** `sessao` nos tokens novos; ausente nos emitidos antes da mudança. */
  tipo?: string
}

/**
 * Nome do cookie que leva a sessão. Só o servidor lê; o JavaScript da página
 * não enxerga o valor (`HttpOnly`), então um XSS não consegue copiá-lo.
 */
export const COOKIE_SESSAO = 'hpv_sessao'

/** Cookie que guarda a espera do código de dispositivo depois do login pelo Google. */
export const COOKIE_PENDENCIA_GOOGLE = 'hpv_google_pendente'

/** Pendência de 10 minutos: quem voltou do Google ainda precisa do código do dispositivo. */
export function assinarPendenciaGoogle(payload: { sub: string; email: string; dispositivo: string }): string {
  return jwt.sign({ ...payload, tipo: 'google-pendente' }, JWT_SECRET, { expiresIn: '10m' })
}

export function lerPendenciaGoogle(token: string | undefined): { sub: string; email: string; dispositivo: string } | null {
  if (!token) return null
  try {
    const dados = jwt.verify(token, JWT_SECRET) as { sub?: string; email?: string; dispositivo?: string; tipo?: string }
    if (dados.tipo !== 'google-pendente' || !dados.sub || !dados.email) return null
    return { sub: dados.sub, email: dados.email, dispositivo: dados.dispositivo ?? '' }
  } catch {
    return null
  }
}

/** Só vale como sessão o token sem `tipo` (emitido antes desta regra) ou com `tipo: "sessao"`. */
export function tokenDeSessao(dados: unknown): TokenPayload | null {
  const d = dados as Partial<TokenPayload> | string
  if (!d || typeof d === 'string' || !d.sub || !d.email) return null
  if (d.tipo !== undefined && d.tipo !== 'sessao') return null
  return d as TokenPayload
}

export function assinarToken(payload: TokenPayload): string {
  /* `expiresIn` vem de variável de ambiente — o tipo estreito do jsonwebtoken
     exige o cast para aceitar qualquer duração válida. */
  return jwt.sign({ ...payload, tipo: 'sessao' }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as SignOptions['expiresIn'] })
}

/* Duração no formato do jsonwebtoken (`30d`, `12h`, `45m`, `90s` ou segundos). */
const UNIDADES_EM_MS: Record<string, number> = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }

function duracaoEmMs(valor: string): number {
  const casa = /^(\d+)([smhd])?$/.exec(valor.trim())
  if (!casa) return 30 * UNIDADES_EM_MS.d!
  return Number(casa[1]) * (UNIDADES_EM_MS[casa[2] ?? 's'] ?? 1_000)
}

/**
 * Acesso por HTTP puro na própria máquina ou na rede local (localhost, IP de LAN,
 * `.local`): é como se testa o container no PC e no celular. Nesse caso o cookie
 * `Secure` seria RECUSADO pelo navegador — o login "dava certo", o cookie nunca
 * ficava, e a primeira recarga caía em 401 e deslogava. Na internet (HTTPS atrás do
 * proxy) nada muda: o cookie continua `Secure`.
 */
function acessoLocalSemTls(request: Request): boolean {
  if (request.secure) return false
  const host = request.hostname
  return (
    host === 'localhost' ||
    host.endsWith('.local') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) || // Tailscale (CGNAT 100.64.0.0/10)
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  )
}

export const cookieSeguro = (request: Request): boolean =>
  request.secure || (EM_PRODUCAO && !acessoLocalSemTls(request))

/** Grava o token no cookie de sessão. Mesma validade do JWT. */
export function definirCookieDeSessao(request: Request, response: Response, token: string): void {
  response.cookie(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: cookieSeguro(request),
    path: '/',
    maxAge: duracaoEmMs(JWT_EXPIRES_IN),
  })
}

/** Apaga o cookie de sessão. Precisa ter as mesmas opções em que foi gravado. */
export function limparCookieDeSessao(request: Request, response: Response): void {
  response.clearCookie(COOKIE_SESSAO, {
    httpOnly: true,
    sameSite: 'strict',
    secure: cookieSeguro(request),
    path: '/',
  })
}

/** Lê um cookie do cabeçalho `Cookie`, sem depender de middleware extra. */
export function lerCookie(request: Request, nome: string): string | undefined {
  const bruto = request.headers.cookie
  if (!bruto) return undefined
  for (const par of bruto.split(';')) {
    const [chave, ...resto] = par.trim().split('=')
    if (chave === nome) return decodeURIComponent(resto.join('='))
  }
  return undefined
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Preenchido pelo middleware de autenticação quando o token vale. */
    usuario?: TokenPayload
  }
}

/**
 * Exige uma sessão válida no cookie `hpv_sessao`.
 *
 * Não aceita mais `Authorization: Bearer`: o token nunca chega ao JavaScript da
 * página, então não há cabeçalho para montar. Responde 401 no mesmo formato
 * que o resto da plataforma: mensagem curta e código para a tela distinguir os
 * motivos.
 */
/**
 * Há uma sessão válida neste pedido? Para decidir sem responder 401: a página
 * inicial usa isto para mandar quem já entrou direto ao aplicativo.
 */
export function temSessaoValida(request: Request): boolean {
  const token = lerCookie(request, COOKIE_SESSAO)
  if (!token) return false
  try {
    return tokenDeSessao(jwt.verify(token, JWT_SECRET)) !== null
  } catch {
    return false
  }
}

let ultimoRegistroDe401 = 0

/**
 * Diagnóstico do "deslogou ao recarregar": todo 401 no `/me` fica registrado com o
 * motivo e o contexto do navegador — se veio cookie, de onde partiu a requisição
 * (`sec-fetch-site`/`sec-fetch-dest`) e o aparelho. Nunca grava o token nem o valor
 * dos cookies, só quantos vieram. No máximo um registro a cada 2 s.
 */
function registrar401DoMe(request: Request, motivo: string): void {
  /* Diagnóstico nunca pode derrubar a requisição: qualquer falha aqui é ignorada. */
  try {
    if (!String(request.originalUrl ?? '').split('?')[0]?.endsWith('/me')) return
    const agora = Date.now()
    if (agora - ultimoRegistroDe401 < 2000) return
    ultimoRegistroDe401 = agora
    const cabecalho = (nome: string) => String(request.headers?.[nome] ?? '-').slice(0, 90)
    const cookies = String(request.headers?.cookie ?? '')
      .split(';')
      .filter((parte) => parte.trim() !== '')
    console.warn(
      `[sessao] 401 no /me motivo=${motivo} cookies=${cookies.length} host=${request.hostname} ` +
        `seguro=${request.secure} fetch-site=${cabecalho('sec-fetch-site')} fetch-dest=${cabecalho('sec-fetch-dest')} ` +
        `ua=${cabecalho('user-agent')}`,
    )
  } catch {
    /* sem diagnóstico, sem problema */
  }
}

export function exigirAutenticacao(request: Request, response: Response, next: NextFunction): void {
  const token = lerCookie(request, COOKIE_SESSAO)
  if (!token) {
    registrar401DoMe(request, 'sem-cookie')
    response.status(401).json({ message: 'Sessão ausente.', code: 'nao-autenticado' })
    return
  }
  try {
    const dados = tokenDeSessao(jwt.verify(token, JWT_SECRET))
    if (!dados) throw new Error('tipo-de-token')   // ex.: pendência do Google não é sessão
    request.usuario = dados
    next()
  } catch {
    registrar401DoMe(request, 'token-invalido')
    response.status(401).json({ message: 'Sessão expirada ou inválida.', code: 'sessao-expirada' })
  }
}
