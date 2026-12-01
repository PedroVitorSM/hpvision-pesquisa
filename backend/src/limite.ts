import { createHash } from 'node:crypto'

import jwt from 'jsonwebtoken'

import type { NextFunction, Request, Response } from 'express'

import { COOKIE_SESSAO, lerCookie } from './auth.js'
import { JWT_SECRET } from './config.js'
import { registrarLog } from './logs.js'

/**
 * Freio de tentativas por origem.
 *
 * ## O buraco que isto fecha
 *
 * `/auth/login` aceitava tentativas sem teto. O código de seis dígitos tem
 * limite de cinco palpites, a senha não tinha nenhum — ou seja, a porta mais
 * fraca era a principal. Um script podia varrer senhas na velocidade que a rede
 * aguentasse.
 *
 * ## Por que em memória, e não em tabela
 *
 * Contador de tentativa é dado quente e descartável: escrever cada requisição
 * no Postgres colocaria uma ida ao banco no caminho de quem está atacando, que
 * é exatamente quem não deve custar caro para o sistema. Um `Map` resolve, e
 * reiniciar o processo zerar os contadores é aceitável — o atacante não escolhe
 * quando o container reinicia.
 *
 * ponytail: janela em memória, um processo. Se um dia houver mais de uma
 * réplica do backend, isto precisa virar Redis — cada réplica teria a própria
 * contagem e o teto efetivo seria multiplicado pelo número delas.
 */

interface Janela {
  /** Quando a janela atual começou. */
  desde: number
  contagem: number
}

/** Um Map por limitador (nome): inundar um deles não expulsa os contadores dos outros (login, recuperação...). */
const PORLIMITADOR = new Map<string, Map<string, Janela>>()
const MAX_JANELAS_EM_MEMORIA = 10_000
function janelasDe(nome: string): Map<string, Janela> {
  let m = PORLIMITADOR.get(nome)
  if (!m) { m = new Map(); PORLIMITADOR.set(nome, m) }
  return m
}

/*
 * Faxina preguiçosa: sem ela o Map cresceria para sempre, uma entrada por IP
 * que já passou por aqui. Roda no próprio caminho da requisição, então não há
 * timer acordando o processo à toa.
 */
let ultimaFaxina = Date.now()
const INTERVALO_FAXINA_MS = 5 * 60 * 1000

function faxinar(janelas: Map<string, Janela>, agora: number, janelaMs: number): void {
  if (agora - ultimaFaxina < INTERVALO_FAXINA_MS && janelas.size < MAX_JANELAS_EM_MEMORIA) return
  ultimaFaxina = agora
  for (const [chave, janela] of janelas) {
    if (agora - janela.desde > janelaMs) janelas.delete(chave)
  }
  if (janelas.size >= MAX_JANELAS_EM_MEMORIA) {
    const excesso = janelas.size - Math.floor(MAX_JANELAS_EM_MEMORIA * 0.75)
    let removidos = 0
    for (const chave of janelas.keys()) {
      janelas.delete(chave)
      removidos += 1
      if (removidos >= excesso) break
    }
  }
}

function consumirJanela(janelas: Map<string, Janela>, chave: string, agora: number, maximo: number, janelaMs: number) {
  const janela = janelas.get(chave)
  if (!janela || agora - janela.desde > janelaMs) {
    const nova: Janela = { desde: agora, contagem: 1 }
    janelas.set(chave, nova)
    return { permitido: true, contagem: 1, restantes: Math.max(0, maximo - 1), faltam: Math.ceil(janelaMs / 1000) }
  }
  janela.contagem += 1
  const faltam = Math.max(1, Math.ceil((janela.desde + janelaMs - agora) / 1000))
  const restantes = Math.max(0, maximo - janela.contagem)
  return {
    permitido: janela.contagem <= maximo,
    contagem: janela.contagem,
    restantes,
    faltam,
  }
}

/**
 * Limita quantas requisições uma origem (e opcionalmente um alvo, como e-mail)
 * faz numa janela de tempo.
 *
 * A chave inclui o NOME da rota: gastar as tentativas de login não deve
 * bloquear a recuperação de senha, que é justamente para onde a pessoa vai
 * quando errou a senha várias vezes.
 */
/**
 * Chave de quem está pedindo. Com `porSessao`, uma sessão aberta conta por si
 * (o cookie vira um resumo, nunca é guardado): atrás de um proxy compartilhado
 * muita gente divide o mesmo IP, e contar por IP puniria todos pelo excesso de
 * um. Sem sessão (anônimo), cai no IP.
 */
function origemDoPedido(request: Request, porSessao: boolean): string {
  const bruto = porSessao ? lerCookie(request, COOKIE_SESSAO) : undefined
  // Cookie forjado não vira chave (senão um atacante expulsaria os contadores reais mandando milhares de cookies falsos).
  let token: string | undefined
  if (bruto) { try { jwt.verify(bruto, JWT_SECRET); token = bruto } catch { token = undefined } }
  if (token) return `sessao:${createHash('sha256').update(token).digest('hex').slice(0, 24)}`
  return `ip:${request.ip ?? 'sem-ip'}`
}

export function limitar(
  nome: string,
  maximo: number,
  janelaMs: number,
  opcoes: { porSessao?: boolean } = {},
) {
  return async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    const agora = Date.now()
    const janelas = janelasDe(nome)
    faxinar(janelas, agora, janelaMs)

    const porIp = consumirJanela(
      janelas,
      `${nome}:${origemDoPedido(request, opcoes.porSessao ?? false)}`,
      agora,
      maximo,
      janelaMs,
    )

    const corpo = (request.body ?? {}) as Record<string, unknown>
    const emailBruto = typeof corpo.email === 'string' ? corpo.email.trim().toLowerCase() : ''
    const porEmail =
      emailBruto.length > 3 && emailBruto.length <= 160
        ? consumirJanela(janelas, `${nome}:email:${emailBruto}`, agora, maximo, janelaMs)
        : null

    const bloqueado = !porIp.permitido || (porEmail !== null && !porEmail.permitido)
    const faltam = porEmail && !porEmail.permitido ? Math.max(porIp.faltam, porEmail.faltam) : porIp.faltam
    const restantes = porEmail ? Math.min(porIp.restantes, porEmail.restantes) : porIp.restantes
    const contagem = porEmail ? Math.max(porIp.contagem, porEmail.contagem) : porIp.contagem

    response.setHeader('X-RateLimit-Limit', String(maximo))
    response.setHeader('X-RateLimit-Remaining', String(restantes))
    response.setHeader('X-RateLimit-Reset', String(faltam))

    if (!bloqueado) {
      next()
      return
    }

    /* Só o primeiro excesso vira log: um script bloqueado insiste, e registrar
       cada tentativa transformaria a auditoria num despejo do próprio ataque. */
    if (contagem === maximo + 1) {
      await registrarLog('limite.excedido', request, { rota: nome, maximo })
    }

    response.setHeader('Retry-After', String(faltam))
    response.status(429).json({
      message: `Tentativas demais (proteção ativa). Aguarde ${faltam >= 60 ? `${Math.ceil(faltam / 60)} minuto(s)` : `${faltam} segundo(s)`} e tente de novo.`,
      code: 'limite-excedido',
      retryAfter: faltam,
    })
  }
}
