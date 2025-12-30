import { useQuery } from '@tanstack/react-query'

import { departmentQueries } from '@/entities/department/api/queries'

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: departmentQueries.getAll,
  })
}
