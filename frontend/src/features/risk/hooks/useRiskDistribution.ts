import { useQuery } from '@tanstack/react-query'

import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { riskService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/** Distribuição e ranking de risco no recorte aplicado — `M` do gabarito. */
export function useRiskDistribution() {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.risk(filtros),
    queryFn: () => riskService.distribution(filtros),
  })
}
