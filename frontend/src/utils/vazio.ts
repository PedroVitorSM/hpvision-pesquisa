/**
 * A descrição de um estado vazio, preferindo o que a FONTE declarou.
 *
 * ## O problema que isto resolve
 *
 * As telas diziam "não há X para os filtros aplicados" — sempre, qualquer que
 * fosse a causa. Mas há duas causas muito diferentes, e a frase só descrevia
 * uma delas:
 *
 * 1. **O filtro é estreito demais.** Existe dado; o recorte é que não o alcança.
 *    Mexer no filtro resolve.
 * 2. **Não existe fonte para aquele recorte.** A API é explícita quando é o
 *    caso: *"Este recorte não tem fonte de dado levantada pelo projeto. Lista
 *    vazia é ausência declarada, não resultado."* Mexer no filtro NUNCA resolve.
 *
 * Mostrar a primeira frase no segundo caso manda a pessoa caçar um filtro que
 * não existe. É o oposto do que o produto promete — *"se algo aparecer null na
 * tela, é resposta, não falha; as telas dizem qual, e por quê"*.
 *
 * ## Por que a fonte vence
 *
 * Quando a resposta traz `source`, ela é a explicação mais próxima da verdade
 * que existe: veio de quem tem o dado, não de um texto escrito na tela meses
 * antes. O texto local fica como queda para quando a resposta não diz nada.
 */
export function descricaoDoVazio(
  fonte: string | null | undefined,
  quandoNaoHaFonte: string,
): string {
  const declarada = (fonte ?? '').trim()
  return declarada.length > 0 ? declarada : quandoNaoHaFonte
}
