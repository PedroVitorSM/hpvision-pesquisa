/**
 * Configuração de ambiente do frontend.
 *
 * Desligar os mocks é uma variável, não uma refatoração: quando a API existir,
 * basta `VITE_ENABLE_MOCKS=false` e apontar `VITE_API_URL`.
 */

export const API_URL: string = import.meta.env.VITE_API_URL ?? '/api'

export function isUsingMocks(): boolean {
  return import.meta.env.VITE_ENABLE_MOCKS !== 'false'
}

/**
 * As telas científicas estão lendo o banco de verdade?
 *
 * `isUsingMocks()` é grosso demais para responder isso. Ele fala da instalação
 * inteira, e a instalação deixou de ter uma origem só: cobertura, mapa,
 * coortes e doses vêm da API epidemiológica (`api/`, SQLite somente leitura),
 * enquanto perfil, alertas e administração vêm do Postgres operacional.
 *
 * A diferença não é cosmética — ela decide o que o selo ao pé de cada gráfico
 * afirma. Enquanto esta função respondia pela variável global, um número lido
 * do TabNet aparecia rotulado como demonstração, que é mentir na direção
 * oposta à de sempre, mas ainda é mentir.
 */
export function dadosCientificosReais(): boolean {
  return import.meta.env.VITE_API_DADOS === 'true'
}

/**
 * Vale a pena subir o Service Worker de demonstração?
 *
 * `isUsingMocks()` responde se os mocks estão LIGADOS. Esta responde se eles
 * têm o que fazer — e as duas divergiram quando a instalação ganhou servidores
 * de verdade.
 *
 * Com `VITE_API_DADOS=true` e `VITE_BACKEND_INTEGRADO=true`, que é o estado de
 * produção hoje, `handlers` sai VAZIO de `mocks/handlers/index.ts`: os três
 * grupos científicos saem por um flag, os três operacionais pelo outro. O
 * worker subia mesmo assim, com zero regras, sem interceptar nada.
 *
 * O custo disso era 186 kB comprimidos — o maior arquivo do build — mais o
 * registro de um Service Worker, na frente do primeiro desenho da tela. Numa
 * página que não faz uma única chamada de API, como a landing, era espera pura.
 *
 * A conta é a mesma de `handlers`, e é de propósito: ela mora aqui, e não lá,
 * para poder ser feita SEM importar o módulo dos mocks — importá-lo para
 * perguntar se ele é necessário traria os 186 kB de volta para responder que
 * eles não eram precisos.
 */
/*
 * É uma CONSTANTE, e não uma função, e isso é o que apaga os 186 kB do build.
 *
 * O Vite troca cada `import.meta.env.*` por um literal de texto na compilação,
 * então esta expressão inteira vira `false` em produção. Sendo um `const` com
 * inicializador literal, o empacotador consegue dobrá-la e eliminar o `if` que
 * a consulta — e, com ele, o `import()` dinâmico lá dentro. O arquivo do MSW
 * deixa de ser gerado.
 *
 * Como função, a mesma conta não some: o empacotador não prova que a chamada é
 * sempre falsa, mantém o `import()` vivo e emite o pedaço. Ele ficava no disco
 * sem nunca ser pedido — inofensivo em tempo de execução, e lixo de 588 kB no
 * que a gente publica.
 */
export const PRECISA_DOS_MOCKS: boolean =
  import.meta.env.VITE_ENABLE_MOCKS !== 'false' &&
  (import.meta.env.VITE_API_DADOS !== 'true' || import.meta.env.VITE_BACKEND_INTEGRADO !== 'true')
