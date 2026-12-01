import { useEffect } from 'react'
import { create } from 'zustand'

interface BreadcrumbState {
  /** Último nível da trilha, quando ele só é conhecido depois do fetch. */
  extra: string | null
  setExtra: (value: string | null) => void
}

const useBreadcrumbStore = create<BreadcrumbState>()((set) => ({
  extra: null,
  setExtra: (value) => set({ extra: value }),
}))

export function useBreadcrumbExtra(): string | null {
  return useBreadcrumbStore((state) => state.extra)
}

/**
 * Publica o nome do recurso aberto no breadcrumb — "Dashboard / Municípios /
 * Orlândia" (item 4). A rota não conhece esse nome; a página, sim.
 */
export function useSetBreadcrumbExtra(value: string | null | undefined): void {
  useEffect(() => {
    useBreadcrumbStore.getState().setExtra(value ?? null)
    return () => useBreadcrumbStore.getState().setExtra(null)
  }, [value])
}
