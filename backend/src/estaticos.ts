import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * `backend/public`, onde o build da Vercel (`scripts/embutir-para-vercel.mjs`)
 * junta os estáticos do app e da landing.
 *
 * A CDN da Vercel NÃO os serve: ela só publica o `public/` que já está no
 * repositório, e essa pasta nasce no build, depois (decisão 019). Por isso a
 * função leva a pasta junto (`includeFiles` no `vercel.json`) e o Express a
 * entrega. Caminho relativo a este arquivo, que vale lá e no PC.
 */
export const PASTA_PUBLICA = fileURLToPath(new URL('../public', import.meta.url))

/** De onde o Express serve os arquivos do app e da landing. */
export function pastasDosEstaticos(naVercel: boolean, cwd: string): { app: string; landing: string } {
  if (naVercel) return { app: PASTA_PUBLICA, landing: PASTA_PUBLICA }
  return {
    app: path.resolve(cwd, 'frontend', 'dist'),
    landing: path.resolve(cwd, 'frontend', 'landing', 'dist'),
  }
}
