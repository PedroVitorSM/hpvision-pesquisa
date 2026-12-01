import { create } from 'zustand'

/** O popup "Novo usuário" é global: abre por cima da tela em que a pessoa está, sem navegar. */
interface NovoUsuarioState {
  aberto: boolean
  abrir: () => void
  fechar: () => void
}

export const useNovoUsuario = create<NovoUsuarioState>((set) => ({
  aberto: false,
  abrir: () => set({ aberto: true }),
  fechar: () => set({ aberto: false }),
}))
