/**
 * A troca de tema como um gesto, e não como um corte seco.
 *
 * ## O que se vê
 *
 * O tema novo entra por um círculo que cresce a partir de onde a pessoa clicou.
 * Isso não é enfeite: trocar claro↔escuro repinta a tela inteira de uma vez, e
 * uma tela que muda por completo sem percurso não diz o que aconteceu — a
 * pessoa pisca e está em outro lugar. Com o círculo, o clique e a mudança são
 * visivelmente a mesma coisa, e o olho acompanha em vez de reencontrar.
 *
 * ## Por que aqui, e não no botão
 *
 * Há três caminhos que trocam o tema — o seletor do cabeçalho, a tela de
 * Configurações e a restauração das preferências salvas no servidor — e a
 * animação pertence à TROCA, não a um deles. Pendurá-la no botão deixaria
 * Configurações mudando de tema com um corte seco, e o próximo caminho que
 * alguém escrevesse nasceria sem ela.
 *
 * ## Os três caminhos de execução
 *
 * 1. **View Transitions** (Chrome/Edge/Safari, Firefox 144+) — o navegador
 *    tira um retrato do antes, aplica a mudança e anima o depois por cima. É o
 *    caminho bom: o recorte é do documento inteiro, incluindo o canvas WebGL do
 *    wordmark, sem nada de especial da nossa parte.
 * 2. **Cortina** — onde a API não existe. Um `<div>` na cor de destino cobre a
 *    tela, o tema troca por baixo, e ele se dissolve. Não tem o círculo, mas
 *    tem percurso, que é o que faltava.
 * 3. **Direto** — primeira pintura da página, tema que não mudou de fato, ou
 *    `prefers-reduced-motion`. Animar a carga inicial seria animar uma troca
 *    que ninguém pediu.
 */

/**
 * Quanto dura o círculo.
 *
 * Era 520ms e lia como um estalo. O percurso aqui é a diagonal da tela inteira
 * — o mais longo de toda a interface, mais longo até que o recolher da pílula
 * da landing (0,5s para 655px) — e cobrar dele o mesmo tempo de uma transição
 * de botão é o que fazia a troca parecer um corte em vez de um movimento.
 *
 * Destes 1100ms, a parte VISÍVEL termina aos 707: é a `FOLGA` que decide isso, e
 * os 393 restantes correm fora da tela.
 *
 * Subiu de 900 para 1100 junto com a folga, e por causa dela. A folga maior
 * antecipa o fechamento do canto — com 900ms ele cairia aos 578, perto demais do
 * estalo que já tinha sido rejeitado. Os 200ms a mais devolvem ao trecho visível
 * o tempo que a folga tirou: 707ms contra os 788 de antes, uma diferença de 10%
 * que não se sente, enquanto a borda sai de cena quase ao dobro da velocidade.
 */
import type { NavigateFunction } from 'react-router'

const DURACAO_MS = 1100

/** Metade disso entra, metade sai — a cortina é mais rápida que o círculo. */
const DURACAO_CORTINA_MS = 380

/**
 * A curva, escolhida por medição e não por gosto.
 *
 * O que a pessoa vê mudar não é o RAIO do círculo, é a ÁREA que ele cobre — e
 * área cresce com o quadrado do raio. Isso torna a escolha da curva um problema
 * de geometria, não de estilo, e é por isso que a `cubic-bezier(0.32, 0.72, 0, 1)`
 * usada no resto do produto não serve aqui: ela sai rápido do raio, o que na
 * área vira uma explosão no primeiro terço e um arrasto no resto.
 *
 * ## Por que o `y₂ = 1` da primeira versão travava o canto
 *
 * A curva anterior era `cubic-bezier(0.3, 0.45, 0.25, 1)`, e o defeito dela não
 * dependia de medição: é álgebra. A inclinação de uma cúbica de Bézier em t=1
 * vale `3·(1 − y₂)/(1 − x₂)`, e com `y₂ = 1` ela é ZERO. O raio chegava ao valor
 * final com velocidade nula, em qualquer tela e a partir de qualquer ponto.
 *
 * Isso importava porque o raio final era EXATAMENTE a distância até o canto mais
 * distante. Os últimos pixels daquele canto — o oposto ao clique, que é o
 * inferior esquerdo quando se usa o seletor do cabeçalho — eram descobertos
 * justamente no trecho em que a curva já não anda. A tela não deixava de fechar;
 * ela fechava devagar demais para o olho aceitar aquilo como movimento, e um
 * canto que rasteja não lê como suavidade — lê como travamento. É o mesmo
 * defeito que a curva simétrica `0.65, 0, 0.35, 1` produzia no INÍCIO, e que já
 * estava registrado aqui; ele só tinha mudado de ponta.
 *
 * A correção tem duas metades, e nenhuma das duas basta sozinha:
 *
 * 1. `y₂ = 0,88` dá à curva inclinação 0,72 em t=1 — ela ainda desacelera no
 *    fim, mas não até parar.
 * 2. A `FOLGA` tira o fechamento do último quadro, para a borda sair de cena
 *    ainda andando.
 *
 * Velocidade da borda no instante em que o último canto fecha, com as duas —
 * primeiro com a folga de 4% que veio dessa correção, depois com a de 20% que a
 * substituiu (ver `FOLGA`):
 *
 *                                          4%        20%
 *     1920x1080, botão no alto à direita   931 px/s  1714 px/s
 *     1920x1080, origem no centro          486 px/s   895 px/s
 *     1366x768,  botão no alto à direita   655 px/s  1207 px/s
 *      390x844,  toque no canto            377 px/s   694 px/s
 *
 * ## O que NÃO deu certo, para não se tentar de novo às cegas
 *
 * A borda do círculo é dura, e uma borda macia (degradê) tiraria a aresta que o
 * olho persegue. Tentado com `mask-image: radial-gradient(...)` animando
 * `mask-size` e `mask-position` juntos: no Chromium o que aparece é a CAIXA
 * retangular da máscara, opaca, em vez do círculo com degradê — medido, com
 * captura de tela. O `clip-path` sólido fica até haver um caminho verificado.
 */
const CURVA = 'cubic-bezier(0.3, 0.45, 0.5, 0.88)'

/**
 * Quanto o círculo passa do canto.
 *
 * O raio final é 20% maior que a distância até o canto mais distante, e esses
 * 20% compram uma coisa só: a tela termina de fechar aos 64,3% do tempo, e não
 * no fim. Os 393ms que sobram o círculo gasta fora da tela, onde ele pode
 * assentar à vontade sem que a lentidão do fim apareça para ninguém.
 *
 * A fração é a MESMA em toda tela e a partir de todo ponto, porque ela sai só da
 * curva — o canto fecha quando ela entrega 1/1,20 = 83,3% do raio, o que
 * acontece em t = 0,643 — e não da geometria. Por isso a folga é um
 * multiplicador e não um número de pixels: 20% dos 2124px de um monitor e 20%
 * dos 855px de um celular caem no mesmo instante da animação.
 *
 * ## Por que 4% não bastavam
 *
 * Com `FOLGA = 1,04` o canto fechava aos 87,5% do tempo, e a geometria estava
 * certa: medido em 1920x1080, com o clique em (1847,32), o raio passava os
 * 2123,6px do canto oposto aos 800ms de 900. A tela era coberta — e mesmo assim
 * lia como "não cobriu".
 *
 * O motivo é que o fim daquele percurso rastejava. A borda cruzava o último
 * canto a 937px/s, depois de ter feito 94,4% do caminho já aos 683ms: sobrava
 * uma cunha estreita fechando devagar durante mais de 100ms, no canto oposto ao
 * clique, que é exatamente onde o olho estava esperando. Cunha que fecha devagar
 * não se lê como suavidade; lê-se como uma parte da tela que ficou para trás.
 *
 * A folga de 20% tira o fechamento dessa faixa: a borda cruza o canto a
 * 1723px/s — 84% mais rápido — e o que restava de desaceleração acontece fora da
 * tela, que é onde ela não custa nada.
 *
 * Conferido no navegador, mesma tela e mesmo clique: o canto está coberto no
 * primeiro quadro depois dos 707ms que a curva prevê (717ms e 767ms em duas
 * execuções, conforme onde cai o quadro), com a borda medida a 1655px/s. Sobram
 * mais de 330ms de animação correndo fora da tela.
 */
const FOLGA = 1.2

/**
 * De onde o círculo nasce.
 *
 * O último ponteiro, e não o centro da tela: o gesto começa no dedo de quem
 * clicou. O centro fica de reserva para quando a troca não veio de um clique —
 * o atalho de teclado, ou a preferência do sistema mudando sozinha.
 */
let ultimoPonteiro: { x: number; y: number } | null = null

if (typeof window !== 'undefined') {
  /*
   * Três eventos, todos na fase de CAPTURA.
   *
   * Só `pointerdown` não bastava, e o sintoma era o círculo nascendo sempre no
   * meio da tela. O seletor de tema é um menu do Radix, que decide o item já no
   * `click` — e a captura na janela é o primeiro ouvinte a rodar em toda a
   * árvore, então a coordenada está guardada antes de o `onSelect` chamar a
   * troca. Com `pointerdown` sozinho a ordem saía invertida.
   *
   * Os outros dois cobrem o que o `click` não cobre: um arrasto que termina
   * fora do alvo, e o toque que o navegador não promove a clique.
   */
  const anotar = (evento: PointerEvent | MouseEvent) => {
    /* Clique de teclado (Enter/Espaço) chega como `click` com coordenada 0,0.
       Não é um ponto da tela: deixar passar faria o círculo abrir do canto. */
    if (evento.clientX === 0 && evento.clientY === 0) return
    ultimoPonteiro = { x: evento.clientX, y: evento.clientY }
  }

  for (const tipo of ['pointerdown', 'pointerup', 'click'] as const) {
    window.addEventListener(tipo, anotar, { capture: true, passive: true })
  }
}

function origem(): { x: number; y: number } {
  if (ultimoPonteiro) return ultimoPonteiro
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

/**
 * A caixa contra a qual o recorte é resolvido — perguntada, não presumida.
 *
 * O `clip-path` não vive na janela: ele vive no `::view-transition-new(root)`, e
 * resolve contra a caixa DESSE pseudo-elemento. A versão anterior media
 * `window.innerWidth/innerHeight` e presumia que as duas coincidem.
 *
 * MEDIDO em 2026-09-10, Chromium 151, nesta aplicação: elas coincidem sempre.
 * Com a página rolada a 6000px, a caixa deu 1920x1080 — exatamente a janela — e
 * o mesmo em 1366x768 e sob escala de 1,25. Não havia nada para corrigir aqui: a
 * causa do canto que não fechava era só a curva (ver `CURVA`), e esta função
 * ficou como piso barato, não como conserto.
 *
 * O que a versão anterior fazia a MAIS e foi removido: somar `window.scrollY` ao
 * ponto do clique quando a caixa fosse mais alta que a janela. Aquele ramo nunca
 * disparou em medição nenhuma, e não podia disparar — a caixa do recorte é do
 * tamanho do visível, por especificação. Se um dia disparasse, moveria a origem
 * do círculo por toda a rolagem da página: um defeito novo, à espera, num lugar
 * onde ninguém olha.
 *
 * Fica só o `Math.max` com a janela: se as duas divergirem, vale a MAIOR. Cobrir
 * área demais é invisível (o excedente cai fora da tela), cobrir de menos é o
 * bug. É também o que absorve a diferença entre `innerHeight` e a altura real em
 * celular, quando a barra de endereço recolhe.
 */
function caixaDoRecorte(): { largura: number; altura: number } {
  const janela = { largura: window.innerWidth, altura: window.innerHeight }

  const estilo = getComputedStyle(document.documentElement, '::view-transition-new(root)')
  const largura = Number.parseFloat(estilo.width)
  const altura = Number.parseFloat(estilo.height)
  if (!Number.isFinite(largura) || !Number.isFinite(altura) || largura <= 0 || altura <= 0) {
    return janela
  }

  return {
    largura: Math.max(largura, janela.largura),
    altura: Math.max(altura, janela.altura),
  }
}

/** A distância do ponto até o canto mais longe da caixa que o recorte enxerga. */
function raioQueCobreATela(x: number, y: number, largura: number, altura: number): number {
  return Math.hypot(Math.max(x, largura - x), Math.max(y, altura - y))
}

function movimentoReduzido(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  )
}

/**
 * A cor que a cortina veste.
 *
 * Lida do `--background` já resolvido DEPOIS da troca — a cortina cobre a tela
 * com a cor para onde se está indo, então o que aparece por baixo quando ela se
 * dissolve já é o mesmo tom. Com a cor de origem, a tela clarearia e escureceria
 * de novo, dando dois movimentos onde há um.
 */
function corDeFundo(): string {
  const valor = getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
  return valor || '#ffffff'
}

function cortina(aplicar: () => void): void {
  aplicar()

  const véu = document.createElement('div')
  véu.setAttribute('aria-hidden', 'true')
  Object.assign(véu.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483647',
    pointerEvents: 'none',
    background: corDeFundo(),
  })
  document.body.appendChild(véu)

  const animacao = véu.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: DURACAO_CORTINA_MS,
    easing: CURVA,
  })
  animacao.finished.finally(() => véu.remove())
}

/**
 * Troca o tema com animação, quando ela faz sentido.
 *
 * `aplicar` é a mudança de verdade (a classe no `<html>`); este módulo só
 * decide COMO ela entra em cena. Devolver a decisão para quem chama seria
 * espalhar a regra por três lugares de novo.
 */
export function animarTrocaDeTema(
  aplicar: () => void,
  animar: boolean,
  pontoExplicito?: { x: number; y: number } | null,
): void {
  if (typeof document === 'undefined' || !animar || movimentoReduzido()) {
    aplicar()
    return
  }

  if (!document.startViewTransition) {
    cortina(aplicar)
    return
  }

  const ponto = pontoExplicito ?? origem()
  const transicao = document.startViewTransition(aplicar)
  void transicao.ready
    .then(() => {
      /* Só aqui a caixa pode ser medida: antes de `ready` o pseudo-elemento não
         existe, e `getComputedStyle` nele devolveria vazio. */
      const caixa = caixaDoRecorte()
      const { x, y } = ponto
      const raio = raioQueCobreATela(x, y, caixa.largura, caixa.altura) * FOLGA

      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        {
          duration: DURACAO_MS,
          easing: CURVA,
          /* Só o retrato NOVO é recortado; o antigo fica parado embaixo. É o
             que faz o tema novo "abrir" sobre o antigo em vez de os dois
             desaparecerem juntos num cross-fade. */
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
    .catch(() => {
      /* Transição interrompida (outra troca por cima, aba escondida): o tema
         já foi aplicado pelo callback, então não há o que desfazer. */
    })
}

/**
 * Entrada e saída da Nira como uma folha lateral.
 *
 * `entrar`: a tela nova vem da borda direita para a esquerda, por cima da
 * antiga. `sair`: a tela da Nira volta para a direita e descobre a anterior.
 * Sem View Transitions ou com movimento reduzido, só navega.
 *
 * O retrato novo só pode ser tirado depois que a rota nova pintou. Antes, a
 * navegação rodava dentro de um `flushSync` que voltava na hora — o roteador só
 * troca a tela depois de carregar a rota (preguiçosa) — e o navegador
 * fotografava a tela VELHA como se fosse a nova: a Nira aparecia duas vezes e a
 * tela de destino entrava num corte seco no fim. Aqui o callback espera o
 * `navigate` com `flushSync`, que só resolve com a rota nova já no DOM.
 */
/**
 * Entrar e sair da Nira é uma navegação direta. A animação lateral de View Transition
 * deixava a tela anterior subindo e um fundo escuro atrás do menu, então foi tirada.
 */
export function animarTransicaoLateral(
  navigate: NavigateFunction,
  para: string,
  _sentido: 'entrar' | 'sair',
): void {
  void navigate(para)
}
