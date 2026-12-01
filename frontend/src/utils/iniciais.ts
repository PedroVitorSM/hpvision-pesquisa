/** Iniciais para o avatar: só letras ("Ana (anasilva)" → "AA", e não "A("). */
export function iniciaisDoNome(nome: string): string {
  const partes = nome
    .split(/\s+/)
    .map((p) => p.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean)
  return partes
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase()
}
