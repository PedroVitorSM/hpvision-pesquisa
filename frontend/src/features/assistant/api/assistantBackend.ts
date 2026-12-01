import { useAuthStore } from '@/stores/authStore'

import type { ModeloDoAssistente } from '@/features/assistant/types'

/** Caminho do backend do Assistente, no mesmo origem da aplicação. */
const baseUrl = import.meta.env.VITE_ASSISTANT_API_URL?.replace(/\/$/, '') || '/api'

/**
 * Cliente do backend do Assistente.
 *
 * Não guarda token: a sessão vai no cookie HttpOnly que o navegador envia sozinho
 * às rotas do mesmo origem. Por isso não há mais segundo token no armazenamento
 * do navegador, e a Nira usa exatamente a sessão da plataforma.
 */
export const assistantBackend = {
  baseUrl,

  /** Há sessão aberta? Com ela, o backend real responde; sem ela, os dados de demonstração. */
  disponivel(): boolean {
    return useAuthStore.getState().user !== null
  },

  /** Catálogo de modelos. Sem sessão não há catálogo: a lista é do servidor. */
  async models(): Promise<ModeloDoAssistente[]> {
    if (!this.disponivel()) return []

    const response = await fetch(`${baseUrl}/assistant/models`, {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`Catálogo indisponível (${response.status}).`)

    return ((await response.json()) as { modelos: ModeloDoAssistente[] }).modelos
  },
}

/**
 * Converte um caminho vindo do backend em URL navegável.
 *
 * O backend devolve `/arquivos/...`; absoluta `http(s)` passa como está,
 * relativa ganha a origem do Assistente sem o sufixo `/api`.
 *
 * Fechado por lista branca, porque o valor vem do bancos que o app lê:
 *  - `data:` só de IMAGEM — `<img>` não executa script, mas um
 *    `data:text/html` navegado direto sim.
 *  - começando em `//` é recusado: URL protocol-relativa apontaria para uma
 *    origem TERCEIRA, escolhida pelo que estiver gravado no banco.
 */
export function resolveAssistantMediaUrl(path: string | null | undefined): string | null {
  if (!path || path.startsWith('//') || path.startsWith('/\\')) return null
  if (/^data:image\//i.test(path)) return path
  if (/^https?:\/\//i.test(path)) return path
  return `${baseUrl.replace(/\/api\/?$/, '')}${path.startsWith('/') ? path : `/${path}`}`
}
