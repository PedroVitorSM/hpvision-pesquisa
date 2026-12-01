import { useQuery } from '@tanstack/react-query'

import { dataService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/**
 * Consultas de fontes e qualidade dos dados — `useDataQuality-BtZer-4b` do gabarito.
 */
export function useDataSources() {
  return useQuery({
    queryKey: queryKeys.dataSources(),
    queryFn: () => dataService.sources(),
  })
}

export function useDataProvenance() {
  return useQuery({
    queryKey: queryKeys.dataProvenance(),
    queryFn: () => dataService.provenance(),
  })
}

export function useDataQuality() {
  return useQuery({
    queryKey: queryKeys.dataQuality(),
    queryFn: () => dataService.quality(),
  })
}

export function useMargemDeErro() {
  return useQuery({
    queryKey: queryKeys.margemDeErro(),
    queryFn: () => dataService.margemDeErro(),
    staleTime: 3_600_000,
  })
}
