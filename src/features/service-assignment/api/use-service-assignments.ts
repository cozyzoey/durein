import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { serviceAssignmentQueries } from '@/entities/service-assignment/api/queries'
import type { ServiceAssignmentInsert } from '@/entities/service-assignment/model/types'

export function useServiceAssignments(serviceId: number) {
  return useQuery({
    queryKey: ['serviceAssignments', serviceId],
    queryFn: () => serviceAssignmentQueries.getByServiceId(serviceId),
    enabled: !!serviceId,
  })
}

export function useUpsertServiceAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (assignment: ServiceAssignmentInsert) =>
      serviceAssignmentQueries.upsert(assignment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceAssignments'] })
    },
  })
}
