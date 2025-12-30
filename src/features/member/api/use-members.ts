import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { memberQueries } from '@/entities/member/api/queries'
import type { MemberInsert } from '@/entities/member/model/types'

export function useMembers() {
  return useQuery({
    queryKey: ['members'],
    queryFn: memberQueries.getAll,
  })
}

export function useCreateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (member: MemberInsert) => memberQueries.create(member),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })
}
