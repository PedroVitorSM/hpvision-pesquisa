import { create } from 'zustand'

import { VERSAO_DO_PASSEIO, paradasPara, type Parada } from './roteiro'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'

/** Mesmo corte do `AppLayout`: até 1023 px é o layout de celular. */
export const CELULAR = '(max-width: 1023px)'

interface EstadoDoPasseio {
  ativo: boolean
  indice: number
  paradas: Parada[]
  avancar: () => void
  voltar: () => void
  /** Concluir ou pular: os dois gravam que a pessoa já viu esta versão. */
  encerrar: (motivo: 'concluido' | 'pulado') => void
}

export const usePasseio = create<EstadoDoPasseio>((set, get) => ({
  ativo: false,
  indice: 0,
  paradas: [],
  avancar: () => {
    const { indice, paradas } = get()
    if (indice + 1 >= paradas.length) get().encerrar('concluido')
    else set({ indice: indice + 1 })
  },
  voltar: () => set((s) => ({ indice: Math.max(0, s.indice - 1) })),
  encerrar: () => {
    set({ ativo: false, indice: 0 })
    useUIStore.getState().marcarPasseioVisto(VERSAO_DO_PASSEIO)
  },
}))

/** Começa o passeio com as paradas que esta pessoa pode ver, no layout atual. */
export function iniciarPasseio(): void {
  const layout = window.matchMedia(CELULAR).matches ? 'celular' : 'desktop'
  usePasseio.setState({
    ativo: true,
    indice: 0,
    paradas: paradasPara(useAuthStore.getState().can, layout),
  })
}
