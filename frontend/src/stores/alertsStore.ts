import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AlertsState {
  /** Momento da última limpeza. `null` = nada foi limpo. */
  clearedAt: string | null
  /** Alertas cujo aviso lateral já foi visto ou dispensado — não voltam a saltar. */
  dispensados: string[]
  clear: () => void
  restore: () => void
  dispensar: (id: string) => void
}

/**
 * Até quando os alertas foram limpos.
 *
 * Um estado só, e não um por tela, porque o painel do cabeçalho e a página de
 * Alertas mostram a mesma coisa: limpar num lugar e o contador do outro seguir
 * marcando quatro seria contradição visível na mesma tela.
 *
 * Guarda uma data, não um booleano. Limpar é dizer "já vi o que havia até
 * agora", e não "não quero mais receber avisos" — com o marco temporal, um
 * alerta gerado depois volta a aparecer sozinho, que é o comportamento certo
 * para uma plataforma de vigilância. Um booleano silenciaria a tela para
 * sempre.
 */
export const useAlertsStore = create<AlertsState>()(
  persist(
    (set) => ({
      clearedAt: null,
      dispensados: [],
      clear: () => set({ clearedAt: new Date().toISOString() }),
      restore: () => set({ clearedAt: null }),
      // Só os 50 últimos: a lista não cresce sem fim no navegador.
      dispensar: (id) =>
        set((state) =>
          state.dispensados.includes(id)
            ? state
            : { dispensados: [...state.dispensados, id].slice(-50) },
        ),
    }),
    {
      name: 'hpvision.alertas',
      version: 2,
      migrate: (persisted) =>
        ({ dispensados: [], ...(persisted as object) }) as unknown as AlertsState,
    },
  ),
)

/** Sobrou depois da limpeza? Só o que é mais recente que ela. */
export function isAfterClear(createdAt: string, clearedAt: string | null): boolean {
  if (!clearedAt) return true
  return Date.parse(createdAt) > Date.parse(clearedAt)
}
