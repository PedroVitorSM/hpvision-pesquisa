/**
 * Handlers do MSW — VAZIO, de propósito (decisão 012, item 7).
 *
 * As fixtures não são reconstruídas: a plataforma consome a API real. Este
 * módulo existe porque `mocks/browser.ts` importa `handlers` no topo do
 * arquivo, e um import sem resolução quebraria a compilação inteira — não só o
 * módulo de demonstração.
 *
 * Ele continua sendo um módulo de verdade, e não um arquivo apagado, por dois
 * motivos:
 *
 * 1. `setupWorker(...handlers)` com lista vazia é um worker que não intercepta
 *    nada. É exatamente o estado correto desta instalação: com os dois backends
 *    no ar, `/api/auth`, `/api/me`, `/api/alertas` e `/api/admin` vão ao
 *    Postgres, e o resto à API epidemiológica.
 * 2. `services/environment.ts` decide se o worker sobe por `PRECISA_DOS_MOCKS`,
 *    que é constante de compilação. Com `VITE_API_DADOS=true` e
 *    `VITE_BACKEND_INTEGRADO=true` — os valores de `.env.development` e
 *    `.env.production` — ela é `false`, o empacotador elimina o `import()`
 *    dinâmico de `mocks/browser` e os 186 kB do MSW não entram no build.
 *
 * `onUnhandledRequest: 'bypass'` em `browser.ts` cobre o caso de o worker subir
 * mesmo assim: o que ele não conhece passa direto para a rede.
 */

export const handlers: never[] = []
