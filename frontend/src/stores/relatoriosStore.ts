import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { DadosDaTabela } from '@/utils/exportarExcel'

/**
 * Relatórios gerados pela pessoa: "Gerar relatório" numa tela ou numa ficha cria um item aqui, e a
 * baixada/impressão só acontece na página Relatórios. Item de FICHA guarda os dados (poucas linhas);
 * item de CONJUNTO guarda só o pedido (conjunto + recorte) e o hub busca os dados quando abre,
 * porque um conjunto pode ter centenas de milhares de linhas.
 */
export interface RelatorioGerado {
  id: string
  titulo: string
  origem: string
  criadoEm: string
  ownerId: string | null
  /** Ficha: os dados já prontos. */
  dados?: DadosDaTabela
  /** Conjunto do hub + recorte (período, uf, sexo). */
  conjunto?: { id: string; periodo: string; uf: string; sexo: string }
}

interface RelatoriosState {
  itens: RelatorioGerado[]
  adicionar: (r: Omit<RelatorioGerado, 'id' | 'criadoEm'>) => string
  remover: (id: string) => void
  limpar: (ownerId: string | null) => void
}

const LIMITE = 40

export const useRelatorios = create<RelatoriosState>()(
  persist(
    (set) => ({
      itens: [],
      adicionar: (r) => {
        const id = `rel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        const item: RelatorioGerado = { ...r, id, criadoEm: new Date().toISOString() }
        set((s) => ({ itens: [item, ...s.itens].slice(0, LIMITE) }))
        return id
      },
      remover: (id) => set((s) => ({ itens: s.itens.filter((i) => i.id !== id) })),
      limpar: (ownerId) => set((s) => ({ itens: s.itens.filter((i) => i.ownerId !== ownerId) })),
    }),
    { name: 'hpvision.relatorios', version: 1 },
  ),
)
