import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { adminService, type AuditFilters } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/**
 * Consulta de auditoria — `k` de `AuditPage-DU80VIB_.js`.
 */
export function useAudit(filters: AuditFilters) {
  return useQuery({
    queryKey: queryKeys.audit(filters),
    queryFn: () => adminService.audit(filters),
    placeholderData: keepPreviousData,
  })
}
