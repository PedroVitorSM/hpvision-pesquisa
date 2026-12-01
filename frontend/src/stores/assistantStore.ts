import { create } from 'zustand'

import type { Anexo, AnalysisContext } from '@/features/assistant/types'

interface AssistantState {
  /** Drawer lateral que acompanha o usuário em todas as telas (item 45). */
  drawerOpen: boolean
  /** Contexto anexado explicitamente por um "Analisar com IA" (item 47). */
  attachedContext: AnalysisContext | null
  /** Se o contexto da página corrente deve acompanhar a pergunta (item 46). */
  usePageContext: boolean
  /** Pergunta pré-preenchida no composer ao abrir o drawer. */
  draft: string
  /**
   * Arquivos anexados à próxima pergunta.
   *
   * No estado global, e não local ao compositor, porque existem DOIS
   * compositores — o da tela do Assistente e o do painel flutuante — e são a
   * mesma conversa. Anexar um relatório no painel e abrir a tela cheia não pode
   * perder o anexo no caminho.
   */
  anexos: Anexo[]
  /**
   * Pesquisa profunda ligada.
   *
   * Também global, e pelo mesmo motivo: é um modo da conversa, não uma
   * preferência de um dos dois campos.
   */
  pesquisaProfunda: boolean
  /**
   * O menu lateral da Nira aberto (no computador). Global porque o chat, o
   * Histórico e as Pesquisas são telas diferentes com o mesmo menu. O modelo
   * não fica mais aqui: é fixo no servidor.
   */
  menuAberto: boolean

  openDrawer: () => void
  closeDrawer: () => void
  toggleDrawer: () => void
  analyse: (context: AnalysisContext, draft?: string) => void
  clearAttachedContext: () => void
  setUsePageContext: (value: boolean) => void
  setDraft: (value: string) => void
  adicionarAnexos: (novos: Anexo[]) => void
  /** Costura o resultado da leitura no anexo que já está na lista. */
  atualizarAnexo: (id: string, mudanca: Partial<Anexo>) => void
  removerAnexo: (id: string) => void
  limparAnexos: () => void
  setPesquisaProfunda: (value: boolean) => void
  setMenuAberto: (value: boolean) => void
}

export const useAssistantStore = create<AssistantState>()((set) => ({
  drawerOpen: false,
  attachedContext: null,
  usePageContext: true,
  draft: '',
  anexos: [],
  pesquisaProfunda: false,
  menuAberto: true,

  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
  toggleDrawer: () => set((state) => ({ drawerOpen: !state.drawerOpen })),

  analyse: (context, draft = '') => set({ drawerOpen: true, attachedContext: context, draft }),

  clearAttachedContext: () => set({ attachedContext: null }),
  setUsePageContext: (value) => set({ usePageContext: value }),
  setDraft: (value) => set({ draft: value }),

  /* Concatena em vez de substituir: escolher arquivos duas vezes some. */
  adicionarAnexos: (novos) => set((state) => ({ anexos: [...state.anexos, ...novos] })),
  /* Por id, e não por índice: a leitura é assíncrona e a pessoa pode remover
     outro anexo enquanto ela acontece. */
  atualizarAnexo: (id, mudanca) =>
    set((state) => ({
      anexos: state.anexos.map((a) => (a.id === id ? { ...a, ...mudanca } : a)),
    })),
  removerAnexo: (id) => set((state) => ({ anexos: state.anexos.filter((a) => a.id !== id) })),
  limparAnexos: () => set({ anexos: [] }),
  setPesquisaProfunda: (value) => set({ pesquisaProfunda: value }),
  setMenuAberto: (value) => set({ menuAberto: value }),
}))
