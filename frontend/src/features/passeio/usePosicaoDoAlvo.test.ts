import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { Parada } from './roteiro'
import { usePosicaoDoAlvo } from './usePosicaoDoAlvo'

/** jsdom não mede nada: cada elemento diz onde está em `data-caixa="x,y,largura,altura"`. */
let medicoes = 0

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'Date'],
  })
  medicoes = 0
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    medicoes++
    const [x = 0, y = 0, w = 0, h = 0] = (this.dataset.caixa ?? '0,0,0,0').split(',').map(Number)
    return {
      x,
      y,
      left: x,
      top: y,
      width: w,
      height: h,
      right: x + w,
      bottom: y + h,
      toJSON: () => ({}),
    } as DOMRect
  })
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const PARADA: Parada = { id: 'mapa', alvo: 'mapa', titulo: 'O mapa', texto: 'O Brasil por estado.' }

function alvo(caixa: string) {
  const el = document.createElement('div')
  el.dataset.passeio = 'mapa'
  el.dataset.caixa = caixa
  document.body.append(el)
  return el
}

const passar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

it('a tela troca o alvo por outro igual (remontagem): o recorte segue o novo', async () => {
  const antigo = alvo('100,100,400,300')
  const { result } = renderHook(() => usePosicaoDoAlvo(PARADA, true))
  await passar(100)
  expect(result.current.caixa).toEqual({ x: 92, y: 92, largura: 416, altura: 316 })
  antigo.remove()
  alvo('600,200,400,300')
  await passar(500)
  expect(result.current.caixa).toEqual({ x: 592, y: 192, largura: 416, altura: 316 })
})

it('com a tela parada, deixa de medir a cada quadro (não pesa parado)', async () => {
  alvo('100,100,400,300')
  renderHook(() => usePosicaoDoAlvo(PARADA, true))
  await passar(1000)
  medicoes = 0
  await passar(2000)
  // medindo a cada quadro seriam ~120 medições em 2 s
  expect(medicoes).toBeLessThan(20)
})

it('parada e depois a tela mexe (dado chegou, layout mudou): o recorte acompanha', async () => {
  const el = alvo('100,100,400,300')
  const { result } = renderHook(() => usePosicaoDoAlvo(PARADA, true))
  await passar(1000)
  el.dataset.caixa = '100,180,400,300'
  await passar(400)
  expect(result.current.caixa).toEqual({ x: 92, y: 172, largura: 416, altura: 316 })
})

it('no celular, o que está atrás do balão (preso embaixo) não conta como à vista: rola', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (consulta: string) =>
      ({
        matches: consulta === '(max-width: 1023px)',
        media: consulta,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  )
  const balao = document.createElement('div')
  balao.dataset.passeioBalao = ''
  balao.dataset.caixa = `16,${window.innerHeight - 280},358,264`
  document.body.append(balao)
  const el = alvo(`20,${window.innerHeight - 200},350,120`)
  renderHook(() => usePosicaoDoAlvo(PARADA, true))
  await passar(100)
  // no celular, centralizar deixaria a metade de baixo atrás do balão: vai o topo para cima
  expect(el.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }))
})

it('o alvo que desce depois de achado (a tela ainda carregava) é rolado quando ela assenta', async () => {
  const el = alvo('100,100,400,100')
  renderHook(() => usePosicaoDoAlvo(PARADA, true))
  await passar(50)
  expect(el.scrollIntoView).not.toHaveBeenCalled()
  // os cartões de cima receberam os dados e empurraram o alvo para fora da tela
  el.dataset.caixa = `100,${window.innerHeight + 400},400,100`
  await passar(1000)
  expect(el.scrollIntoView).toHaveBeenCalled()
})

it('rolagem acorda a medição na hora, sem esperar a checagem lenta', async () => {
  const el = alvo('100,100,400,300')
  const { result } = renderHook(() => usePosicaoDoAlvo(PARADA, true))
  await passar(1000)
  el.dataset.caixa = '100,40,400,300'
  window.dispatchEvent(new Event('scroll'))
  await passar(40)
  expect(result.current.caixa).toEqual({ x: 92, y: 32, largura: 416, altura: 316 })
})
