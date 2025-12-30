import { useQuery } from '@tanstack/react-query'

import { roleTypeQueries } from '@/entities/role-type/api/queries'

export function useRoleTypes() {
  return useQuery({
    queryKey: ['roleTypes'],
    queryFn: roleTypeQueries.getAll,
  })
}
