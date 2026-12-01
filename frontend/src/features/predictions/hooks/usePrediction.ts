import { useQuery } from '@tanstack/react-query'

import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { predictionService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/** Estimativa de cobertura para o horizonte selecionado — `z` do gabarito. */
export function usePrediction(horizon: number) {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.predictions(filtros, horizon),
    queryFn: () => predictionService.result(filtros, horizon),
  })
}
