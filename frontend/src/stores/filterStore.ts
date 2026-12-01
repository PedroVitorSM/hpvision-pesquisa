import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

import type { AgeGroup, Dose, Sex } from '@/types/domain'

export interface GlobalFilters {
  /** Período em anos, no formato "2018-2026". */
  period: string
  uf: string | null
  municipalityId: string | null
  ageGroup: AgeGroup
  sex: Sex
  dose: Dose
}

/** O padrão que valia até 17/09/2026 — ver a migração da persistência. */
const PERIODO_ANTIGO = '2014-2026'

export const DEFAULT_FILTERS: GlobalFilters = {
  /*
    Abre em 2025 — o último ano com numerador NACIONAL.

    Era "Todos os anos" (`2014-2026`), que para a lacuna significa 2026: um ano
    só de São Paulo e ainda incompleto. Quem abria a plataforma via o mapa do
    Brasil quase todo vazio antes de qualquer escolha. 2025 tem os 5.570
    municípios em 27 UFs, então a primeira tela já mostra o país.

    Escolher um ano NÃO encolhe o gráfico: `lerRecorte` devolve a série inteira
    e usa o ano como referência (o rótulo passa a ser "Até 2025"). E a cobertura
    continua parando em 2022 por limite da fonte, com a ressalva de sempre.

    O valor tem de ser IDÊNTICO ao de uma opção da lista, e `2025-2025` é uma
    delas: já ficou em '2018-2026', que não existia, e o gatilho do Select
    renderizava VAZIO — o componente casa por valor, não por proximidade.

    Quando 2023 ou 2026 virarem nacionais, este ano é candidato a mudar.
  */
  period: '2025-2025',
  /*
    O padrão é TODOS os estados, e não São Paulo.

    `uf: 'SP'` era herança de quando a base só tinha São Paulo: o filtro nascia
    preenchido porque não havia alternativa. Com os 5.571 municípios do Brasil
    na base, um filtro que nasce restrito esconde o resto sem dizer — a pessoa
    abre a plataforma achando que está vendo o país e está vendo um estado.

    Padrão amplo é o que combina com "aplicar um filtro": começa em tudo, e
    quem recorta escolhe recortar. A medida de cobertura continua existindo só
    onde existe, e é o dado que declara isso — não o filtro.
  */
  uf: null,
  municipalityId: null,
  ageGroup: 'todas',
  sex: 'todos',
  dose: 'todas',
}

interface FilterState {
  /** O que está valendo para as consultas. */
  applied: GlobalFilters
  /** O que o usuário está montando na barra, antes de clicar em Aplicar. */
  draft: GlobalFilters
  setDraft: (patch: Partial<GlobalFilters>) => void
  apply: () => void
  reset: () => void
  /** Aplica direto, sem passar pelo rascunho (usado por atalhos e links). */
  applyNow: (patch: Partial<GlobalFilters>) => void
}

/**
 * O recorte SOBREVIVE ao recarregar.
 *
 * Antes não: escolher São Paulo, faixa e ano, apertar F5 e a tela voltava ao
 * padrão. Num painel que se usa por horas, isso obriga a refazer a mesma
 * seleção toda vez que a aba recarrega ou o celular descarta a página em
 * segundo plano — e o recorte é justamente o estado que descreve o que a
 * pessoa está investigando.
 *
 * Só o APLICADO é guardado, e o rascunho nasce dele. Guardar o rascunho faria
 * uma escolha abandonada no meio — aberta, não confirmada — voltar como se
 * fosse decisão; o botão "Aplicar" existe exatamente para separar as duas
 * coisas.
 *
 * "Limpar filtros" continua sendo a única forma de voltar ao padrão, e agora
 * limpa também o que está gravado.
 */
/**
 * A migração do recorte gravado — exportada para ser testável.
 *
 * Só reescreve quem estava no padrão ANTIGO, ou seja, quem nunca escolheu
 * período nenhum. Escolha de verdade é preservada: sobrescrevê-la seria trocar
 * a decisão de quem usa por uma nossa.
 */
export function migrarFiltros(guardado: unknown, versao: number): unknown {
  const estado = guardado as { applied?: GlobalFilters } | undefined
  if (versao >= 2 || !estado?.applied) return estado
  if (estado.applied.period !== PERIODO_ANTIGO) return estado
  return { ...estado, applied: { ...estado.applied, period: DEFAULT_FILTERS.period } }
}

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      applied: DEFAULT_FILTERS,
      draft: DEFAULT_FILTERS,

      setDraft: (patch) => set((state) => ({ draft: { ...state.draft, ...patch } })),
      apply: () => set((state) => ({ applied: state.draft })),
      reset: () => set({ applied: DEFAULT_FILTERS, draft: DEFAULT_FILTERS }),
      applyNow: (patch) =>
        set((state) => {
          const next = { ...state.applied, ...patch }
          return { applied: next, draft: next }
        }),
    }),
    {
      name: 'hpvision.filtros',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ applied: state.applied }),
      /*
       * Versão 2: o padrão de período mudou de "Todos os anos" para 2025.
       *
       * Sem migração a mudança não alcançaria NINGUÉM que já tivesse aberto o
       * app: o recorte fica gravado no navegador, e o padrão novo só valeria
       * para quem chega pela primeira vez. É o modo de falha em que o código
       * está certo e a tela continua igual — e quem testa conclui que não
       * funcionou.
       *
       * Só reescreve quem estava no padrão ANTIGO, ou seja, quem nunca
       * escolheu período nenhum. Escolha de verdade é preservada: sobrescrevê-la
       * seria trocar a decisão de quem usa por uma nossa.
       */
      version: 2,
      migrate: migrarFiltros,
      /*
       * Ao voltar do armazenamento, o rascunho recebe o aplicado.
       *
       * Sem isto a barra de filtros abriria mostrando o PADRÃO enquanto as
       * consultas já rodariam com o recorte gravado — a tela diria "todos os
       * estados" exibindo dados de São Paulo. `partialize` não guarda o
       * rascunho de propósito; é aqui que ele é reconstruído.
       */
      merge: (guardado, atual) => {
        const aplicado = (guardado as { applied?: GlobalFilters } | undefined)?.applied
        if (!aplicado) return atual
        const completo = { ...DEFAULT_FILTERS, ...aplicado }
        return { ...atual, applied: completo, draft: completo }
      },
    },
  ),
)

/**
 * Quantos filtros diferem do padrão — alimenta o indicador "N filtros ativos"
 * do header (item 88).
 */
export function countActiveFilters(filters: GlobalFilters): number {
  return (Object.keys(DEFAULT_FILTERS) as (keyof GlobalFilters)[]).filter(
    (key) => filters[key] !== DEFAULT_FILTERS[key],
  ).length
}

/** Rascunho e aplicado divergem? Habilita/desabilita o botão "Aplicar". */
export function hasPendingChanges(draft: GlobalFilters, applied: GlobalFilters): boolean {
  return (Object.keys(DEFAULT_FILTERS) as (keyof GlobalFilters)[]).some(
    (key) => draft[key] !== applied[key],
  )
}
