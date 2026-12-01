/**
 * O nome do motor que respondeu uma fala. O id gravado é "provedor/modelo" (ex.: "nvidia/mistralai/mistral-large-4-1t-a52b").
 * Conversas antigas guardam ids do motor anterior; esses não têm nome a mostrar e ficam sem rótulo.
 */
const PROVEDORES: Record<string, string> = { nvidia: 'NVIDIA' }

export function rotuloDoModelo(modeloId: string | null | undefined): string | null {
  if (!modeloId) return null
  const [provedor, ...resto] = modeloId.split('/')
  const nome = provedor ? PROVEDORES[provedor] : undefined
  return nome ? `${nome} · ${resto.join('/')}` : null
}
