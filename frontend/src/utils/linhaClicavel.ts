import type { KeyboardEvent, MouseEvent } from 'react'

/**
 * Controles que valem por si dentro de uma linha clicável.
 *
 * `[role="button"]` está fora da lista de propósito: a própria linha usa esse
 * papel, e incluí-lo faria toda linha parecer o próprio controle interno.
 * Quem monta um controle com `role` em vez de elemento nativo precisa marcá-lo
 * com `data-parar-linha`.
 */
const CONTROLES = 'a[href], button, input, select, textarea, [data-parar-linha]'

/**
 * O clique veio de um controle DENTRO da linha, e não da linha?
 *
 * ## O defeito que isto conserta
 *
 * Uma linha clicável abre o painel de detalhe. Mas a linha também carrega
 * controles próprios — o link do nome, o botão "Visualizar", o "Comparar", o
 * de análise por IA. Clicar num deles disparava **os dois gestos**: o painel
 * lateral abria e, no mesmo clique, a navegação levava para outra tela. Quem
 * usou descreveu exatamente assim: *"aparece o menu lateral e depois carrega
 * as infos em outra tela"*.
 *
 * Não é escolha entre os dois — é um gesto virando dois resultados. O painel
 * abre para trás de uma tela que já mudou, e ao voltar ele ainda está lá.
 *
 * ## Por que aqui, e não um `stopPropagation` em cada controle
 *
 * `stopPropagation` já existia em dois links, e é justamente essa a forma de
 * conserto que falha: ela precisa ser lembrada em **todo** controle novo que
 * alguém colocar numa linha, e o esquecimento não faz barulho — nenhum teste
 * quebra, nada avisa, só o gesto duplo aparece na tela meses depois. Foi assim
 * que os três botões de ação da lista de municípios e o link de município das
 * campanhas ficaram de fora.
 *
 * Invertendo, a regra passa a morar num lugar só: a LINHA decide não agir
 * quando o alvo tem ação própria. Controle novo dentro dela já nasce correto.
 *
 * ## Teclado
 *
 * Serve aos dois eventos porque o problema é o mesmo: Enter com o foco num
 * link interno dispara o link E sobe até a linha.
 */
export function veioDeControleInterno(evento: MouseEvent | KeyboardEvent): boolean {
  const alvo = evento.target
  const linha = evento.currentTarget
  if (!(alvo instanceof Element) || !(linha instanceof Element)) return false

  const controle = alvo.closest(CONTROLES)
  if (controle === null) return false

  /* `contains`, e não só `!== linha`: `closest` sobe sem limite e pode parar
     num controle FORA desta linha — ela dentro de um card clicável, por
     exemplo. Esse não é controle interno, e travar a linha por causa dele
     mataria o clique legítimo. */
  return controle !== linha && linha.contains(controle)
}
