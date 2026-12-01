import { useQuery } from '@tanstack/react-query'

import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { dashboardService, gapService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/** Resumo da Visão Geral no recorte aplicado — `De` do gabarito. */
export function useDashboard() {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.dashboard(filtros),
    queryFn: () => dashboardService.summary(filtros),
  })
}

/** Quantas pessoas faltam vacinar, por município — `Ee` do gabarito. */
export function useLacuna() {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.lacuna(filtros),
    queryFn: () => gapService.byMunicipality(filtros),
  })
}
