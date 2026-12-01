import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
})

/*
 * jsdom não implementa estes — Radix, Recharts e o Motion dependem deles.
 *
 * `prefers-reduced-motion` responde `true`: os testes verificam o conteúdo
 * final, não quadros intermediários de animação. É também o caminho que
 * precisa continuar correto — com movimento reduzido, todo valor tem de
 * aparecer já no valor certo, sem depender de nenhuma animação rodar.
 */
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

// Os stores persistidos (tema, sessão, preferências de UI) precisam de um
// storage; este ambiente jsdom não expõe um.
if (!globalThis.localStorage) {
  const store = new Map<string, string>()
  const memoryStorage: Storage = {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    removeItem: (key) => void store.delete(key),
    setItem: (key, value) => void store.set(key, String(value)),
  }
  Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage, writable: true })
}

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

/*
 * `scrollIntoView` também não existe no jsdom, e a tabela de risco rola até o
 * município escolhido. Sem o dublê, o pedido de animação estoura DEPOIS de o
 * teste passar — e derruba a execução inteira, escondendo o resultado real.
 */
Element.prototype.scrollIntoView ??= () => {}

/*
 * O `Reveal` anima ao entrar na viewport, e isso depende de
 * IntersectionObserver — que o jsdom não implementa. O dublê reporta o
 * elemento como já visível, então os testes enxergam o estado final.
 */
globalThis.IntersectionObserver ??= class {
  readonly root = null
  readonly rootMargin = ''
  readonly thresholds: readonly number[] = []

  private readonly callback: IntersectionObserverCallback

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
  }

  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    )
  }
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
} as unknown as typeof IntersectionObserver
