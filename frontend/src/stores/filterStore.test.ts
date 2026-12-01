import { beforeEach, describe, expect, it } from 'vitest'

import {
  DEFAULT_FILTERS,
  countActiveFilters,
  hasPendingChanges,
  migrarFiltros,
  useFilterStore,
} from '@/stores/filterStore'
import { queryKeys } from '@/services/queryKeys'

describe('filtros globais', () => {
  beforeEach(() => {
    useFilterStore.getState().reset()
  })

  it('só muda a consulta depois de aplicar', () => {
    const before = queryKeys.dashboard(useFilterStore.getState().applied)

    useFilterStore.getState().setDraft({ ageGroup: '9-14' })
    expect(queryKeys.dashboard(useFilterStore.getState().applied)).toEqual(before)

    useFilterStore.getState().apply()
    expect(queryKeys.dashboard(useFilterStore.getState().applied)).not.toEqual(before)
  })

  it('conta apenas o que difere do padrão', () => {
    expect(countActiveFilters(DEFAULT_FILTERS)).toBe(0)
    expect(countActiveFilters({ ...DEFAULT_FILTERS, sex: 'feminino', dose: 'primeira' })).toBe(2)
  })

  it('sabe quando há rascunho pendente', () => {
    expect(hasPendingChanges(DEFAULT_FILTERS, DEFAULT_FILTERS)).toBe(false)

    useFilterStore.getState().setDraft({ dose: 'segunda' })
    const { draft, applied } = useFilterStore.getState()
    expect(hasPendingChanges(draft, applied)).toBe(true)
  })

  it('limpar devolve rascunho e aplicado ao padrão', () => {
    useFilterStore.getState().setDraft({ sex: 'masculino' })
    useFilterStore.getState().apply()
    useFilterStore.getState().reset()

    expect(useFilterStore.getState().applied).toEqual(DEFAULT_FILTERS)
    expect(useFilterStore.getState().draft).toEqual(DEFAULT_FILTERS)
  })
})

/*
 * O recorte fica gravado no navegador, então mudar o padrão não alcança quem
 * já abriu o app. A migração existe para isso — e não pode passar por cima de
 * quem escolheu um período de verdade.
 */
describe('migração do recorte gravado', () => {
  it('quem estava no padrão antigo passa a abrir em 2025', () => {
    const saida = migrarFiltros({ applied: { ...DEFAULT_FILTERS, period: '2014-2026' } }, 1) as {
      applied: { period: string }
    }
    expect(saida.applied.period).toBe(DEFAULT_FILTERS.period)
    expect(DEFAULT_FILTERS.period).toBe('2025-2025')
  })

  it('quem escolheu um período continua com o dele', () => {
    const escolhido = { applied: { ...DEFAULT_FILTERS, period: '2019-2019', uf: 'BA' } }
    expect(migrarFiltros(escolhido, 1)).toEqual(escolhido)
  })

  it('não mexe em quem já está na versão nova, nem em armazenamento vazio', () => {
    const novo = { applied: { ...DEFAULT_FILTERS, period: '2014-2026' } }
    expect(migrarFiltros(novo, 2)).toEqual(novo)
    expect(migrarFiltros(undefined, 1)).toBeUndefined()
  })
})
