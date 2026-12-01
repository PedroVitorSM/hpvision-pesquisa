/**
 * Identificador deste navegador.
 *
 * Não é rastreamento: é o que permite ao servidor saber que ESTE navegador já
 * passou pela verificação por código desta conta. Vive no `localStorage`, então
 * limpar os dados do site o descarta — e o próximo login pede um código novo,
 * que é exatamente o comportamento correto.
 *
 * `crypto.randomUUID` existe em todo navegador que roda esta aplicação; a queda
 * cobre contexto sem `crypto` (HTTP puro em rede local) para o login não
 * quebrar por falta de identificador.
 */

const CHAVE = 'hpvision.dispositivo'

function sortear(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`
}

export function idDoDispositivo(): string {
  const guardado = localStorage.getItem(CHAVE)
  if (guardado) return guardado
  const novo = sortear()
  localStorage.setItem(CHAVE, novo)
  return novo
}
