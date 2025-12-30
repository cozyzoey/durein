import { useQuery } from '@tanstack/react-query'

import { memberQueries } from '@/entities/member/api/queries'

export function useMembers() {
  return useQuery({
    queryKey: ['members'],
    queryFn: memberQueries.getAll,
  })
}
