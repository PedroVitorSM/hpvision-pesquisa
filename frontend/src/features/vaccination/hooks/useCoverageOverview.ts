import { useQuery } from '@tanstack/react-query'

import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { coverageService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

import type { CoverageOverview } from '@/types/operations'

export type CoverageOverviewComAviso = CoverageOverview & {
  aviso?: string | null
}

/** Visão consolidada da cobertura vacinal no recorte aplicado — `W` do gabarito. */
export function useCoverageOverview() {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.coverage(filtros),
    queryFn: () => coverageService.overview(filtros) as Promise<CoverageOverviewComAviso>,
  })
}
