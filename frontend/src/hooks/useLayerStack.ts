import { useEffect, useRef } from 'react'

type FecharCamada = () => void

interface RegistroCamada {
  id: string
  fechar: FecharCamada
}

/** Pilha global de camadas em memória (LIFO). */
const pilhaDeCamadas: RegistroCamada[] = []

export function empilharCamada(id: string, fechar: FecharCamada): void {
  const idx = pilhaDeCamadas.findIndex((c) => c.id === id)
  if (idx !== -1) {
    pilhaDeCamadas.splice(idx, 1)
  }
  pilhaDeCamadas.push({ id, fechar })
}

export function desempilharCamada(id: string): void {
  const idx = pilhaDeCamadas.findIndex((c) => c.id === id)
  if (idx !== -1) {
    pilhaDeCamadas.splice(idx, 1)
  }
}

export function fecharCamadaDoTopo(): boolean {
  const topo = pilhaDeCamadas.pop()
  if (topo) {
    topo.fechar()
    return true
  }
  return false
}

export function ehCamadaDoTopo(id: string): boolean {
  if (pilhaDeCamadas.length === 0) return false
  return pilhaDeCamadas.at(-1)?.id === id
}

export function obterPilhaDeCamadas(): readonly RegistroCamada[] {
  return pilhaDeCamadas
}

export function limparPilhaDeCamadas(): void {
  pilhaDeCamadas.length = 0
}

let listenerRegistrado = false

function garantirOuvinteGlobal(): void {
  if (typeof window === 'undefined' || listenerRegistrado) return
  listenerRegistrado = true

  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pilhaDeCamadas.length > 0) {
        // Intercepta e fecha rigorosamente a camada mais recente, sem fechar as camadas anteriores
        e.preventDefault()
        e.stopPropagation()
        fecharCamadaDoTopo()
      }
    },
    { capture: true },
  )
}

/**
 * Hook para integrar qualquer modal, popup, seletor ou folha à pilha de camadas ordenada.
 * Garante fechamento de um nível por vez via Escape ou ações de fechar.
 */
export function useLayer(ativo: boolean, fechar: FecharCamada, customId?: string) {
  const idRef = useRef<string>(customId ?? `camada_${Math.random().toString(36).slice(2, 9)}`)
  const fecharRef = useRef(fechar)
  fecharRef.current = fechar

  useEffect(() => {
    garantirOuvinteGlobal()
  }, [])

  useEffect(() => {
    const id = idRef.current
    if (ativo) {
      empilharCamada(id, () => fecharRef.current())
      return () => {
        desempilharCamada(id)
      }
    }
  }, [ativo])

  return {
    id: idRef.current,
    ehTopo: () => ehCamadaDoTopo(idRef.current),
    fecharTopo: fecharCamadaDoTopo,
  }
}
