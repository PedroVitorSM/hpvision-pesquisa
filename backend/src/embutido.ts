/**
 * O que o backend lê do disco, embutido no código para a Vercel (decisão 016).
 *
 * Na Vercel o backend vira uma função, e o disco dela só tem o que o empacotador
 * enxergou nos `import`. As migrações `.sql` e as páginas HTML do build não
 * entram. Por isso `scripts/embutir-para-vercel.mjs` reescreve ESTE arquivo
 * durante o build de lá, com o conteúdo de cada um.
 *
 * No repositório ele fica vazio, de propósito: vazio, `db.ts` e `index.ts`
 * leem do disco, como sempre foi no Docker. Rodou o script no PC? Volte este
 * arquivo com `git checkout -- backend/src/embutido.ts` antes de commitar.
 */
export const MIGRACOES_EMBUTIDAS: ReadonlyArray<readonly [nome: string, sql: string]> = []

/** Chaves: `landing/index`, `landing/termos`, `landing/privacidade`, `landing/excluir-conta`, `landing/aplicativo`, `app/index`. */
export const PAGINAS_EMBUTIDAS: Readonly<Record<string, string>> = {}
