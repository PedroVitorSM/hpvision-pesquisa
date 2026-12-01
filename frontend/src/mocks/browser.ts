import { setupWorker } from 'msw/browser'

import { handlers } from '@/mocks/handlers'

export const worker = setupWorker(...handlers)

/** Tempo após o qual a interface aparece mesmo sem o worker pronto. */
const STARTUP_TIMEOUT_MS = 8000

let ready = false
const listeners = new Set<() => void>()

/** `true` quando o worker já está interceptando as chamadas. */
export function mocksReady(): boolean {
  return ready
}

/**
 * Avisa quando o worker ficar pronto **depois** do primeiro render.
 *
 * É o que permite recuperar as telas que carregaram cedo demais: em vez de
 * ficarem no estado de erro para sempre, elas refazem a consulta assim que a
 * interceptação começa a valer.
 */
export function onMocksReady(listener: () => void): () => void {
  if (ready) {
    listener()
    return () => {}
  }
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Sobe o Service Worker de mocks.
 *
 * A espera tem limite para não deixar a tela branca se o registro travar —
 * mas **desistir da espera não é desistir do worker**: ele continua subindo em
 * segundo plano e, quando ficar pronto, avisa quem estiver ouvindo. Antes o
 * timeout abandonava o worker, e numa máquina carregada a aplicação inteira
 * ficava sem interceptação: toda chamada virava 404 e todas as telas caíam no
 * estado de erro.
 */
export async function startMockServer(): Promise<boolean> {
  const start = worker
    .start({
      onUnhandledRequest: 'bypass',
      quiet: true,
      serviceWorker: { url: '/mockServiceWorker.js' },
    })
    .then(() => {
      ready = true
      for (const listener of listeners) listener()
      listeners.clear()
      return true
    })
    .catch((error: unknown) => {
      console.error('[HPVISION] Falha ao iniciar os dados de demonstração.', error)
      return false
    })

  const timeout = new Promise<false>((resolve) => {
    setTimeout(() => resolve(false), STARTUP_TIMEOUT_MS)
  })

  return Promise.race([start, timeout])
}
