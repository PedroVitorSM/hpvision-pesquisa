import { randomUUID } from 'node:crypto'

import { pool } from './db.js'

/**
 * Storage dos arquivos enviados (hoje, só a logo institucional), no Postgres.
 *
 * ## Por que no banco, e não em disco
 *
 * Antes era um volume do Docker. Na Vercel (decisão 016) o backend é uma
 * função e o disco dela some a cada nova instância. A logo tem no máximo 2 MB
 * e há uma por conta: cabe numa coluna `bytea` (tabela `arquivos`, migração
 * 024) sem trazer um serviço de objetos, com credenciais e região, só para isso.
 */

const TIPOS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
}

/** Teto por arquivo. Logo institucional não passa disto. */
export const LIMITE_BYTES = 2 * 1024 * 1024

export class ArquivoInvalido extends Error {}

/**
 * Grava um data URI e devolve o nome dele.
 *
 * O nome é sorteado, e não derivado do que o usuário mandou: nome vindo do
 * cliente é o caminho clássico de escrever onde não devia (`../../`).
 * Sorteando, não existe entrada do usuário na chave.
 */
export async function gravarDataUri(dataUri: string): Promise<string> {
  const casamento = /^data:([\w/+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUri)
  if (!casamento) throw new ArquivoInvalido('Formato de imagem não reconhecido.')

  const [, tipo, base64] = casamento
  const extensao = TIPOS[tipo!]
  if (!extensao) throw new ArquivoInvalido('Envie PNG, JPEG, WebP ou SVG.')

  const bytes = Buffer.from(base64!, 'base64')
  if (bytes.byteLength > LIMITE_BYTES) throw new ArquivoInvalido('A imagem é grande demais.')

  const nome = `${randomUUID()}${extensao}`
  await pool.query('INSERT INTO arquivos (nome, tipo, bytes) VALUES ($1, $2, $3)', [nome, tipo, bytes])
  return nome
}

/** O arquivo gravado, ou `null` se não existe. */
export async function lerArquivo(nome: string): Promise<{ tipo: string; bytes: Buffer } | null> {
  const { rows } = await pool.query<{ tipo: string; bytes: Buffer }>(
    'SELECT tipo, bytes FROM arquivos WHERE nome = $1',
    [nome],
  )
  return rows[0] ?? null
}

/** Apaga o arquivo anterior. Falha aqui não pode derrubar a troca da logo. */
export async function apagar(nome: string | null): Promise<void> {
  if (!nome) return
  await pool.query('DELETE FROM arquivos WHERE nome = $1', [nome]).catch((causa) => {
    console.warn('[arquivos] não apagou', nome, causa instanceof Error ? causa.message : causa)
  })
}
