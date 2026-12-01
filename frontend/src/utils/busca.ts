/**
 * Busca por nome, do jeito que quem procura espera.
 *
 * ## O que havia antes
 *
 * `nome.toLowerCase().includes(termo)`, e mais nada. Três defeitos vinham daí,
 * e os três apareciam em uso normal:
 *
 * - **acento.** Ninguém põe o til no teclado do celular. "vitoria" não achava
 *   "Vitória", e lista vazia lê-se como "não existe";
 * - **ordem.** Procurar "sao paulo" trazia 4 resultados com São Paulo em
 *   terceiro, atrás de "São Paulo das Missões". O que se procura tem de vir
 *   primeiro;
 * - **palavras soltas.** "paulo sao" não achava nada, e "s paulo" também não —
 *   `includes` exige a frase inteira, na ordem, com os mesmos espaços.
 *
 * ## O que ela faz
 *
 * Normaliza os dois lados, quebra o termo em palavras e exige que TODAS
 * apareçam — em qualquer ordem. Depois ordena por quão bem casou, porque achar
 * e achar rápido são coisas diferentes: uma lista com o resultado certo em
 * décimo é uma lista que falhou.
 */

/**
 * Tira acento, caixa e pontuação.
 *
 * O hífen vira espaço em vez de sumir: "Xique-Xique" precisa casar tanto com
 * "xique xique" quanto com "xiquexique", e virar espaço atende os dois porque a
 * comparação é por palavra.
 */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Quão bem `texto` responde a `termo`. Menor é melhor; `null` é "não responde".
 *
 * As faixas são por INTENÇÃO, não por afinidade de letras:
 *
 * | nota | o que significa |
 * |---|---|
 * | 0 | é exatamente o que se digitou |
 * | 1 | começa com o que se digitou |
 * | 2 | alguma palavra começa com cada pedaço digitado |
 * | 3 | contém a frase |
 * | 4 | contém todas as palavras, em qualquer ordem |
 *
 * O desempate dentro da faixa é pelo comprimento do nome: entre "Curitiba" e
 * "Curitibanos", quem procurou "curitiba" quis o primeiro. Sem isso a ordem
 * ficava alfabética, e "Curitibanos" vinha antes por acaso.
 */
export function pontuar(texto: string, termo: string): number | null {
  const alvo = normalizar(texto)
  const busca = normalizar(termo)
  if (!busca) return 0
  if (alvo === busca) return 0
  if (alvo.startsWith(busca)) return 1

  const palavras = alvo.split(' ')
  const pedacos = busca.split(' ')

  /* Cada pedaço digitado tem de iniciar ALGUMA palavra do nome — é o que faz
     "s paulo" achar "São Paulo" e "xique xique" achar "Xique-Xique". */
  if (pedacos.every((pedaco) => palavras.some((palavra) => palavra.startsWith(pedaco)))) return 2
  if (alvo.includes(busca)) return 3
  if (pedacos.every((pedaco) => alvo.includes(pedaco))) return 4
  return null
}

/**
 * Filtra e ordena uma lista pelo termo digitado.
 *
 * Sem termo devolve a lista intacta — na ordem em que veio, que já é a
 * alfabética do serviço. Reordenar uma lista que ninguém pediu para ordenar
 * seria trocar uma ordem conhecida por outra sem motivo.
 */
export function buscar<T>(itens: readonly T[], termo: string, texto: (item: T) => string): T[] {
  if (!normalizar(termo)) return [...itens]
  const marcados: Array<{ item: T; nota: number; tamanho: number }> = []
  for (const item of itens) {
    const bruto = texto(item)
    const nota = pontuar(bruto, termo)
    if (nota !== null) marcados.push({ item, nota, tamanho: normalizar(bruto).length })
  }
  marcados.sort((a, b) => a.nota - b.nota || a.tamanho - b.tamanho)
  return marcados.map((m) => m.item)
}
