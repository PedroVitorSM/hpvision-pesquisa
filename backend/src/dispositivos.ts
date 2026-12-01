import { createHash } from 'node:crypto'
import type { Request } from 'express'

import { pool } from './db.js'

/**
 * Navegadores verificados.
 *
 * ## O que isto protege
 *
 * Senha vazada, sozinha, deixa de bastar: quem a tiver ainda precisa do código
 * enviado ao e-mail para abrir o primeiro acesso naquele navegador. É a mesma
 * ideia da verificação em duas etapas, cobrando o segundo fator só quando o
 * dispositivo é novo — pedir código em toda entrada faria as pessoas
 * desligarem a proteção.
 *
 * ## Por que o identificador é hasheado
 *
 * A tabela guarda o SHA-256, nunca o valor em claro. Um vazamento do banco não
 * pode entregar identificadores prontos para forjar um dispositivo conhecido.
 */

export function hashDoDispositivo(dispositivoId: string): string {
  return createHash('sha256').update(dispositivoId).digest('hex')
}

/** O identificador que o navegador manda em toda chamada de login. */
export function dispositivoDaRequisicao(request: Request): string | null {
  const cabecalho = request.headers['x-dispositivo']
  const valor = Array.isArray(cabecalho) ? cabecalho[0] : cabecalho
  const bruto = (valor ?? (request.body as { dispositivoId?: string } | undefined)?.dispositivoId ?? '').trim()
  /* Comprimento mínimo: um identificador de dois caracteres seria adivinhável
     por força bruta, e um vazio marcaria todo mundo como o mesmo aparelho. */
  return bruto.length >= 16 ? bruto : null
}

/** "Chrome no Linux", a partir do user-agent — para a pessoa reconhecer a linha. */
export function rotuloDoNavegador(userAgent: string): string {
  const navegador =
    /Edg\//.test(userAgent) ? 'Edge'
    : /OPR\//.test(userAgent) ? 'Opera'
    : /Firefox\//.test(userAgent) ? 'Firefox'
    : /Chrome\//.test(userAgent) ? 'Chrome'
    : /Safari\//.test(userAgent) ? 'Safari'
    : 'Navegador'

  const sistema =
    /Android/.test(userAgent) ? 'Android'
    : /iPhone|iPad/.test(userAgent) ? 'iOS'
    : /Windows/.test(userAgent) ? 'Windows'
    : /Mac OS X/.test(userAgent) ? 'macOS'
    : /Linux/.test(userAgent) ? 'Linux'
    : 'sistema desconhecido'

  return `${navegador} no ${sistema}`
}

/** Este navegador já foi verificado por esta conta? */
export async function dispositivoConhecido(
  usuarioId: string,
  dispositivoId: string | null,
): Promise<boolean> {
  if (!dispositivoId) return false
  const resultado = await pool.query(
    'SELECT 1 FROM dispositivos WHERE usuario_id = $1 AND dispositivo_hash = $2',
    [usuarioId, hashDoDispositivo(dispositivoId)],
  )
  if (!resultado.rowCount) return false
  /* Marca o uso sem bloquear a resposta do login. */
  pool
    .query('UPDATE dispositivos SET ultimo_uso_em = now() WHERE usuario_id = $1 AND dispositivo_hash = $2', [usuarioId, hashDoDispositivo(dispositivoId)])
    .catch(() => { /* só marca o uso; falha transitória do banco não derruba o processo nem o login */ })
  return true
}

/** Registra o navegador depois de o código ter sido conferido. */
export async function registrarDispositivo(
  usuarioId: string,
  dispositivoId: string,
  request: Request,
): Promise<void> {
  await pool.query(
    `INSERT INTO dispositivos (usuario_id, dispositivo_hash, rotulo, ip)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (usuario_id, dispositivo_hash)
     DO UPDATE SET ultimo_uso_em = now()`,
    [
      usuarioId,
      hashDoDispositivo(dispositivoId),
      rotuloDoNavegador(String(request.headers['user-agent'] ?? '')),
      request.ip ?? null,
    ],
  )
}
