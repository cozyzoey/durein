import { useQuery } from '@tanstack/react-query'

import { teamQueries } from '@/entities/team/api/queries'

export function useTeams() {
  return useQuery({
    queryKey: ['teams'],
    queryFn: teamQueries.getAll,
  })
}
