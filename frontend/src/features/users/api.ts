import { useQuery } from '@tanstack/react-query'

import { adminService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/**
 * Consultas de usuários e sistema — `useUsers-CrApTZYA` do gabarito.
 */
export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users(),
    queryFn: () => adminService.users(),
  })
}

export function useSystem() {
  return useQuery({
    queryKey: queryKeys.system(),
    queryFn: () => adminService.system(),
    refetchInterval: 60_000,
  })
}
