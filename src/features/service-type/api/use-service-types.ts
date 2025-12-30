import { useQuery } from '@tanstack/react-query'

import { serviceTypeQueries } from '@/entities/service-type/api/queries'

export function useServiceTypes() {
  return useQuery({
    queryKey: ['serviceTypes'],
    queryFn: serviceTypeQueries.getAll,
  })
}
