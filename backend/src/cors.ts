import { CORS_ORIGINS, EM_PRODUCAO } from './config.js'

/**
 * Origem aceita no CORS — e é aqui que `*` vira regra, e não passe livre.
 *
 * Em DESENVOLVIMENTO vale o que sempre valeu: `CORS_ORIGINS=*` espelha
 * qualquer origem, para o Vite da :5190 conversar sem arrumar lista de nada.
 *
 * Em PRODUÇÃO o espelho seria porta de saída: qualquer site da internet
 * pediria a nossa API com `Origin` aceito e leria a resposta — daí o item
 * "CORS `*` só em dev". Lá manda a lista `CORS_ORIGINS`.
 *
 * O `*` não é morto de vez porque o container local roda com
 * `NODE_ENV=production` (a imagem é a de produção) e matá-lo aqui quebraria o
 * Vite da :5190, que é cruzado por origem. O acordo: com
 * `*` em produção, só origens de LOOPBACK passam — a máquina de quem
 * desenvolve. Um site de terceiros continua sem cabeçalho nenhum.
 *
 * Num arquivo próprio (assim como `cabecalhos.ts`) para que um teste suba
 * exatamente esta regra com outro ambiente e sem tocar no banco: importar
 * `index.ts` rodaria `initDatabase()` de verdade.
 */
export const ORIGEM_DE_LOOPBACK = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/

export function origemPermitida(
  origem: string | undefined,
  proximo: (erro: Error | null, permitido?: boolean) => void,
): void {
  /* Sem `Origin` não há navegador a proteger (curl, health check, servidor a
     servidor); a lista explícita vale igual nos dois ambientes. */
  if (!origem || CORS_ORIGINS.includes(origem)) {
    proximo(null, true)
    return
  }
  if (CORS_ORIGINS.includes('*')) {
    proximo(null, !EM_PRODUCAO || ORIGEM_DE_LOOPBACK.test(origem))
    return
  }
  proximo(null, false)
}
