/**
 * Achar e medir o que a Nira ilumina, e onde o balão cabe. Só DOM e geometria: testável sem React.
 */

export interface Caixa {
  x: number
  y: number
  largura: number
  altura: number
}

type Lado = 'baixo' | 'cima' | 'direita' | 'esquerda' | 'centro'

const MARGEM = 16
/** Espaço entre o recorte e o balão. */
const DISTANCIA = 14

function visivel(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

/**
 * O primeiro `data-passeio="<id>"` visível. O mesmo id pode existir nos dois layouts
 * (menu lateral no computador, botão do menu no celular): o escondido mede 0×0.
 */
export function encontrarAlvo(id: string, raiz: ParentNode = document): HTMLElement | null {
  const candidatos = raiz.querySelectorAll<HTMLElement>(`[data-passeio="${CSS.escape(id)}"]`)
  for (const el of candidatos) if (visivel(el)) return el
  return null
}

/**
 * Procura o alvo até `tempoMs` (a tela pode estar montando); sem ele, `null`. O `sinal` para a
 * procura na hora (o passeio saiu da parada): devolve `null` e não deixa relógio rodando.
 */
export function esperarAlvo(
  id: string,
  {
    tempoMs = 1500,
    intervaloMs = 100,
    sinal,
  }: { tempoMs?: number; intervaloMs?: number; sinal?: AbortSignal } = {},
): Promise<HTMLElement | null> {
  return new Promise((resolver) => {
    const inicio = Date.now()
    let relogio: ReturnType<typeof setTimeout> | undefined
    const parar = () => {
      clearTimeout(relogio)
      resolver(null)
    }
    if (sinal?.aborted) return parar()
    sinal?.addEventListener('abort', parar, { once: true })
    const tentar = () => {
      const el = encontrarAlvo(id)
      if (el || Date.now() - inicio >= tempoMs) {
        sinal?.removeEventListener('abort', parar)
        return resolver(el)
      }
      relogio = setTimeout(tentar, intervaloMs)
    }
    tentar()
  })
}

/**
 * Como rolar até o alvo, ou `null` para não rolar. `tela` é a parte útil (no celular, acima do
 * balão). Inteiro nela: não rola. Maior que ela com o topo no terço de cima: também não
 * (centralizar jogaria a pessoa para o meio da página). Senão, centraliza o que cabe e mostra o
 * topo do que não cabe — inclusive quando só a borda de cima aparece, lá embaixo.
 */
export function comoRolar(
  r: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right' | 'height'>,
  tela: { largura: number; altura: number },
): 'center' | 'start' | null {
  const inteiro = r.top >= 0 && r.bottom <= tela.altura && r.left >= 0 && r.right <= tela.largura
  if (inteiro) return null
  if (r.height > tela.altura) return r.top >= 0 && r.top <= tela.altura / 3 ? null : 'start'
  return 'center'
}

export function caixaComFolga(r: DOMRect, folga = 8): Caixa {
  return {
    x: r.left - folga,
    y: r.top - folga,
    largura: r.width + folga * 2,
    altura: r.height + folga * 2,
  }
}

const limitar = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max))

/**
 * Onde o balão fica: do lado do alvo com mais espaço livre (desempate: baixo, cima, direita,
 * esquerda), sempre dentro da tela com 16 px de margem. Sem alvo, no centro.
 */
export function posicaoDoBalao(
  alvo: Caixa | null,
  balao: { largura: number; altura: number },
  tela: { largura: number; altura: number },
): { x: number; y: number; lado: Lado } {
  const maxX = tela.largura - MARGEM - balao.largura
  const maxY = tela.altura - MARGEM - balao.altura
  if (!alvo) {
    return {
      x: limitar((tela.largura - balao.largura) / 2, MARGEM, maxX),
      y: limitar((tela.altura - balao.altura) / 2, MARGEM, maxY),
      lado: 'centro',
    }
  }
  const espacos: Array<[Exclude<Lado, 'centro'>, number, number]> = [
    ['baixo', tela.altura - (alvo.y + alvo.altura), balao.altura],
    ['cima', alvo.y, balao.altura],
    ['direita', tela.largura - (alvo.x + alvo.largura), balao.largura],
    ['esquerda', alvo.x, balao.largura],
  ]
  const cabe = espacos.find(([, livre, precisa]) => livre >= precisa + DISTANCIA + MARGEM)
  const [lado] = cabe ?? espacos.reduce((a, b) => (b[1] - b[2] > a[1] - a[2] ? b : a))
  const centroX = alvo.x + alvo.largura / 2 - balao.largura / 2
  const centroY = alvo.y + alvo.altura / 2 - balao.altura / 2
  const pos =
    lado === 'baixo'
      ? { x: centroX, y: alvo.y + alvo.altura + DISTANCIA }
      : lado === 'cima'
        ? { x: centroX, y: alvo.y - DISTANCIA - balao.altura }
        : lado === 'direita'
          ? { x: alvo.x + alvo.largura + DISTANCIA, y: centroY }
          : { x: alvo.x - DISTANCIA - balao.largura, y: centroY }
  return { x: limitar(pos.x, MARGEM, maxX), y: limitar(pos.y, MARGEM, maxY), lado }
}
