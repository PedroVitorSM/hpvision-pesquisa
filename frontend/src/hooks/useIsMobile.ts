import { useEffect, useState } from 'react'
import { Monitor, Smartphone, Tablet } from 'lucide-react'

/** Mesmo ponto de corte do `md` do Tailwind, para não haver duas verdades. */
const CONSULTA = '(max-width: 767px)'

/** A faixa entre `md` e `lg`: tablet em retrato, e notebook em janela dividida. */
const CONSULTA_TABLET = '(min-width: 768px) and (max-width: 1023px)'

/**
 * Assina uma media query e devolve se ela casa.
 *
 * Com `inicial`, o primeiro valor já é o real — lazy initializer, sem um quadro
 * intermediário de "desktop". Use quando a troca de forma depende do tamanho da
 * tela no PRIMEIRO render, como a tabela responsiva, que não pode montar as
 * duas versões enquanto mede. Sem ele, o estado começa em `false` e o valor
 * real chega no efeito, antes da pintura — a escolha certa quando o custo do
 * valor errado é montar e desmontar uma árvore (a folha inferior do
 * `useIsMobile`).
 */
function useConsulta(consulta: string, inicial = false): boolean {
  const [casa, setCasa] = useState(() =>
    inicial ? typeof window !== 'undefined' && window.matchMedia(consulta).matches : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia(consulta)
    const aplicar = () => setCasa(media.matches)
    aplicar()
    media.addEventListener('change', aplicar)
    return () => media.removeEventListener('change', aplicar)
  }, [consulta])

  return casa
}

/**
 * Casa uma media query qualquer, com o primeiro valor já verdadeiro.
 *
 * Pensada para decidir QUAL forma montar no primeiro render — a tabela
 * responsiva usa para montar cards OU tabela, nunca os dois.
 */
export function useMediaQuery(consulta: string): boolean {
  return useConsulta(consulta, true)
}

/**
 * Está num aparelho estreito?
 *
 * Usado para trocar a FORMA de um componente, não só o estilo dele: um menu
 * flutuante vira folha ancorada na base do celular, e isso é troca de árvore,
 * não de classe — CSS sozinho não resolve.
 *
 * Começa em `false` mesmo no celular: o primeiro valor real chega no efeito,
 * antes da pintura. Assumir "desktop" evita montar uma folha inferior por um
 * quadro e trocá-la em seguida.
 */
export function useIsMobile(): boolean {
  return useConsulta(CONSULTA)
}

/**
 * Até onde uma camada flutuante vira folha: celular e tablet (telas até 1023px).
 * Proporciona o efeito folha (bottom sheet) moderno em dispositivos de toque.
 */

/**
 * Esta camada deve subir do rodapé, em vez de flutuar ancorada?
 *
 * Separada de `useIsMobile` de propósito. Aquele decide QUAL NAVEGAÇÃO montar,
 * e a faixa do tablet tem navegação própria — arrastá-lo para dentro do
 * "celular" trocaria a árvore inteira do `AppLayout`. Este decide só a forma de
 * um menu, e aí o tablet pertence ao mesmo lado do celular: é um aparelho de
 * toque, onde o polegar alcança a base da tela e não o topo, e onde um menu
 * ancorado a um gatilho pequeno é um alvo pior do que uma folha.
 *
 * Continua separada de `useIsMobile` mesmo com o mesmo ponto de corte: uma
 * decide navegação, a outra decide forma de painel, e elas já divergiram uma
 * vez. Nomes distintos deixam a próxima divergência ser uma escolha, e não um
 * efeito colateral.
 */
export function useCamadaEmFolha(): boolean {
  /* Camadas flutuantes (menus, popovers, listas, fichas) são as mesmas do computador em qualquer tela: ancoradas ao gatilho. */
  return false
}

/**
 * Está na faixa do tablet (768–1023px)?
 *
 * É a faixa onde nenhuma das duas outras navegações serve. A lateral do desktop
 * come 256px de uma janela de 768 — sobram 450px de conteúdo, e qualquer tabela
 * da plataforma pede 900+. As abas de rodapé do celular, por outro lado, gastam
 * um alvo de 48px por módulo numa tela que tem largura de sobra para escrever o
 * nome deles.
 *
 * Aqui entra a linha horizontal (`AppNavMenu`): custa ~56px de altura, mostra os
 * cinco módulos com o nome escrito e devolve a largura inteira ao conteúdo.
 */
export function useIsTablet(): boolean {
  return useConsulta(CONSULTA_TABLET)
}

/**
 * O aparelho tem ALGUM meio de entrada grosseiro — um dedo.
 *
 * `any-pointer` e não `pointer`: o segundo descreve o ponteiro PRIMÁRIO, e um
 * iPad com teclado e trackpad acoplados responde `fine` por ele. O aparelho não
 * deixou de ser tablet por ganhar um trackpad, e era isso que fazia o ícone
 * cair em monitor.
 */
const CONSULTA_TOQUE = '(any-pointer: coarse)'

/**
 * Um tablet tem as DUAS dimensões grandes.
 *
 * É o que separa um tablet de um telefone, e largura sozinha não separa: um
 * iPad mini em retrato mede 744px e cai na faixa que o resto do sistema chama
 * de "celular" — era por isso que o ícone do tema aparecia como telefone num
 * tablet. Já um telefone deitado tem 844 de largura e 390 de altura, e passaria
 * por qualquer teste que olhasse só a largura.
 *
 * Os dois pisos são diferentes de propósito. 600 na largura porque nenhum
 * telefone chega perto disso em pé. 480 na ALTURA porque o navegador come
 * altura: um tablet deitado com barra de endereço e abas mede uns 586px, e com
 * o piso em 600 ele era classificado como telefone — foi o defeito medido.
 * O telefone mais largo deitado tem 430px de altura, então 480 ainda separa os
 * dois com folga.
 */
const CONSULTA_TABLET_FISICO = '(min-width: 600px) and (min-height: 480px)'

/**
 * O ícone que representa ESTE aparelho.
 *
 * Serve ao tema "Sistema", que não é um lugar — é "o que o seu aparelho já
 * decidiu". Um monitor desenhado num celular diz a coisa errada: sugere que a
 * preferência vem de outra máquina, e não do aparelho na mão de quem lê.
 *
 * NÃO usa os pontos de corte de layout, e é de propósito. Aqueles respondem
 * "quanto espaço há" — um notebook com a janela estreita cai na faixa do
 * celular, e é correto que caia, porque o layout depende do espaço. Aqui a
 * pergunta é outra: "que aparelho é este", e ela se responde pelo tipo de
 * ponteiro mais o tamanho físico da tela.
 */
export function useIconeDoAparelho(): typeof Monitor {
  const porToque = useConsulta(CONSULTA_TOQUE, true)
  const grande = useConsulta(CONSULTA_TABLET_FISICO, true)
  const largo = useConsulta('(min-width: 1024px)', true)

  /*
   * Uma dimensão pequena descarta tablet, em qualquer orientação.
   *
   * Telefone em pé tem largura curta; deitado, altura curta. Tablet tem as duas
   * folgadas nas duas posições. Esta é a única pergunta que separa os dois com
   * confiança — e ela vem PRIMEIRO. Na ordem anterior a faixa de largura era
   * consultada antes, e um tablet de 744px caía em "celular" sem nunca chegar
   * aqui: era o defeito.
   */
  if (!grande) return Smartphone

  /* Largo e sem toque é computador. Largo COM toque é tablet deitado — um iPad
     em paisagem passa de 1024 e continua sendo tablet. */
  if (largo && !porToque) return Monitor
  return Tablet
}
