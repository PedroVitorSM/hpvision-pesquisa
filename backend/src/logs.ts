import type { Request } from 'express'

import { pool } from './db.js'

/**
 * Registro de auditoria em tabela própria.
 *
 * Auditoria não pode derrubar o fluxo principal: qualquer falha aqui é
 * engolida. Os eventos seguem o vocabulário documentado na migration 002.
 */
export async function registrarLog(
  evento: string,
  request: Request,
  detalhe?: unknown,
  usuarioId?: string,
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO logs (usuario_id, evento, detalhe, ip, user_agent)
       VALUES ($1, $2, $3::jsonb, $4, $5)`,
      [
        usuarioId ?? request.usuario?.sub ?? null,
        evento,
        detalhe !== undefined ? JSON.stringify(detalhe) : null,
        request.ip ?? null,
        (request.headers['user-agent'] ?? '').slice(0, 300) || null,
      ],
    )
  } catch {
    /* Silêncio: log não pode quebrar login ou pergunta. */
  }
}