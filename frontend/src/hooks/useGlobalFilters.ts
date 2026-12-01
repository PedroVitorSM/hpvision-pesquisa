import { useFilterStore } from '@/stores/filterStore'
import type { GlobalFilters } from '@/stores/filterStore'

/** Filtros em vigor. É deles que toda query key deriva. */
export function useAppliedFilters(): GlobalFilters {
  return useFilterStore((state) => state.applied)
}
