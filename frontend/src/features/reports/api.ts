import { useQuery } from '@tanstack/react-query'

import { reportService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/**
 * Consulta de relatórios — `Ce` de `ReportsPage-BRiP9rGV.js`.
 */
export function useReports() {
  return useQuery({
    queryKey: queryKeys.reports(),
    queryFn: () => reportService.list(),
  })
}
