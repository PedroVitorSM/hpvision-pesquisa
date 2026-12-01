import { afterEach, describe, expect, it, vi } from 'vitest'

import { comoRolar, encontrarAlvo, esperarAlvo, posicaoDoBalao } from './alvo'

/** jsdom não mede nada: cada elemento recebe o tamanho que o teste pedir em `data-tamanho="LxA"`. */
function medirPeloAtributo() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const [largura = 0, altura = 0] = (this.dataset.tamanho ?? '0x0').split('x').map(Number)
    return {
      x: 10,
      y: 20,
      left: 10,
      top: 20,
      width: largura,
      height: altura,
      right: 10 + largura,
      bottom: 20 + altura,
      toJSON: () => ({}),
    } as DOMRect
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('encontrarAlvo', () => {
  it('pega o primeiro alvo VISÍVEL quando o mesmo id existe nos dois layouts', () => {
    medirPeloAtributo()
    document.body.innerHTML =
      '<aside data-passeio="menu" data-tamanho="0x0" id="escondido"></aside><button data-passeio="menu" data-tamanho="40x40" id="visivel"></button>'
    expect(encontrarAlvo('menu')?.id).toBe('visivel')
  })

  it('sem nenhum visível devolve null', () => {
    medirPeloAtributo()
    document.body.innerHTML = '<div data-passeio="menu" data-tamanho="0x0"></div>'
    expect(encontrarAlvo('menu')).toBeNull()
  })
})

describe('esperarAlvo', () => {
  it('acha o alvo que aparece depois (rota carregando)', async () => {
    vi.useFakeTimers()
    medirPeloAtributo()
    const achado = esperarAlvo('mapa', { tempoMs: 300, intervaloMs: 50 })
    setTimeout(() => {
      document.body.innerHTML = '<div data-passeio="mapa" data-tamanho="200x100" id="m"></div>'
    }, 100)
    await vi.advanceTimersByTimeAsync(400)
    expect((await achado)?.id).toBe('m')
  })

  it('desiste depois do tempo e devolve null', async () => {
    vi.useFakeTimers()
    medirPeloAtributo()
    const achado = esperarAlvo('nada', { tempoMs: 300, intervaloMs: 50 })
    await vi.advanceTimersByTimeAsync(400)
    expect(await achado).toBeNull()
  })

  it('para de procurar quando o passeio sai da parada, sem relógio solto', async () => {
    vi.useFakeTimers()
    medirPeloAtributo()
    const controle = new AbortController()
    const achado = esperarAlvo('mapa', { tempoMs: 1500, intervaloMs: 100, sinal: controle.signal })
    await vi.advanceTimersByTimeAsync(200)
    controle.abort()
    expect(vi.getTimerCount()).toBe(0)
    document.body.innerHTML = '<div data-passeio="mapa" data-tamanho="200x100"></div>'
    await vi.advanceTimersByTimeAsync(400)
    expect(await achado).toBeNull()
  })
})

describe('comoRolar', () => {
  const tela = { largura: 1440, altura: 900 }
  const caixa = (top: number, altura: number) => ({
    top,
    bottom: top + altura,
    left: 100,
    right: 500,
    height: altura,
  })

  it.each([
    ['inteiro na tela: não rola', caixa(100, 200), null],
    ['pequeno abaixo da tela: centraliza', caixa(1000, 100), 'center'],
    ['pequeno acima da tela: centraliza', caixa(-300, 200), 'center'],
    ['pequeno cortado no rodapé: centraliza', caixa(800, 200), 'center'],
    [
      'maior que a tela com o topo à vista: não rola (nada de ir ao meio da página)',
      caixa(100, 2000),
      null,
    ],
    ['maior que a tela com o topo acima: mostra o topo', caixa(-500, 2000), 'start'],
    [
      'maior que a tela com só a borda de cima à vista, lá embaixo: mostra o topo',
      caixa(800, 2000),
      'start',
    ],
    ['maior que a tela com o topo abaixo: mostra o topo', caixa(1200, 2000), 'start'],
  ] as const)('%s', (_, r, esperado) => {
    expect(comoRolar(r, tela)).toBe(esperado)
  })
})

describe('posicaoDoBalao', () => {
  const tela = { largura: 1440, altura: 900 }
  const balao = { largura: 360, altura: 200 }

  it('sem alvo fica no centro', () => {
    expect(posicaoDoBalao(null, balao, tela).lado).toBe('centro')
  })

  it('alvo no topo: balão embaixo dele', () => {
    const p = posicaoDoBalao({ x: 600, y: 10, largura: 100, altura: 40 }, balao, tela)
    expect(p.lado).toBe('baixo')
    expect(p.y).toBeGreaterThanOrEqual(50)
  })

  it('alvo colado no rodapé: balão em cima', () => {
    expect(posicaoDoBalao({ x: 600, y: 840, largura: 100, altura: 50 }, balao, tela).lado).toBe(
      'cima',
    )
  })

  it('nunca sai da tela (margem de 16 px)', () => {
    for (const x of [0, 1400]) {
      const p = posicaoDoBalao({ x, y: 10, largura: 40, altura: 40 }, balao, tela)
      expect(p.x).toBeGreaterThanOrEqual(16)
      expect(p.x + balao.largura).toBeLessThanOrEqual(tela.largura - 16)
    }
  })
})
