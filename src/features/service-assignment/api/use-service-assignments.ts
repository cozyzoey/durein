import type { InfiniteData } from '@tanstack/react-query'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { Member } from '@/entities/member/model/types'
import type { ServiceWithDetails } from '@/entities/service/model/types'
import { serviceAssignmentQueries } from '@/entities/service-assignment/api/queries'
import type { ServiceAssignmentInsert } from '@/entities/service-assignment/model/types'

export interface AssignmentWithMember extends ServiceAssignmentInsert {
  member?: Member | null
}

interface ServicePage {
  services: ServiceWithDetails[]
  year: number
  month: number
  pageParam: number
  initialLoadEnd?: number
}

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
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceAssignments'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useBatchUpsertAssignments() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (assignments: AssignmentWithMember[]) =>
      Promise.all(
        assignments.map((a) =>
          serviceAssignmentQueries.upsert({
            service_id: a.service_id,
            role_type_id: a.role_type_id,
            assignee_type: a.assignee_type,
            member_id: a.member_id,
            team_id: a.team_id,
            department_id: a.department_id,
          })
        )
      ),
    onMutate: async (assignments) => {
      await queryClient.cancelQueries({ queryKey: ['services', 'infinite'] })
      const previousData = queryClient.getQueryData<
        InfiniteData<ServicePage, number>
      >(['services', 'infinite'])

      if (previousData) {
        queryClient.setQueryData<InfiniteData<ServicePage, number>>(
          ['services', 'infinite'],
          {
            ...previousData,
            pages: previousData.pages.map((page) => ({
              ...page,
              services: page.services.map((service) => {
                const serviceAssignments = assignments.filter(
                  (a) => a.service_id === service.id
                )
                if (serviceAssignments.length === 0) return service

                const updatedAssignments = [...service.assignments]
                for (const assignment of serviceAssignments) {
                  const existingIdx = updatedAssignments.findIndex(
                    (a) =>
                      a.role_type_id === assignment.role_type_id &&
                      a.assignee_type === assignment.assignee_type &&
                      (assignment.assignee_type === 'MEMBER'
                        ? a.member_id === assignment.member_id
                        : a.department_id === assignment.department_id)
                  )
                  const existingAssignment = updatedAssignments[existingIdx]
                  const optimisticAssignment = {
                    id: existingAssignment?.id ?? Date.now() + Math.random(),
                    service_id: assignment.service_id,
                    role_type_id: assignment.role_type_id,
                    assignee_type: assignment.assignee_type,
                    member_id: assignment.member_id,
                    team_id: assignment.team_id,
                    department_id: assignment.department_id,
                    role_type: existingAssignment?.role_type ?? {
                      id: assignment.role_type_id,
                      name: '',
                      is_active: true,
                    },
                    member:
                      assignment.member ?? existingAssignment?.member ?? null,
                    department: null,
                  }
                  if (existingIdx >= 0) {
                    updatedAssignments[existingIdx] = optimisticAssignment
                  } else {
                    updatedAssignments.push(optimisticAssignment)
                  }
                }
                return { ...service, assignments: updatedAssignments }
              }),
            })),
          }
        )
      }

      return { previousData }
    },
    onError: (_err, _assignments, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['services', 'infinite'], context.previousData)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceAssignments'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useDeleteAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => serviceAssignmentQueries.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['services', 'infinite'] })
      const previousData = queryClient.getQueryData<
        InfiniteData<ServicePage, number>
      >(['services', 'infinite'])

      if (previousData) {
        queryClient.setQueryData<InfiniteData<ServicePage, number>>(
          ['services', 'infinite'],
          {
            ...previousData,
            pages: previousData.pages.map((page) => ({
              ...page,
              services: page.services.map((service) => ({
                ...service,
                assignments: service.assignments.filter((a) => a.id !== id),
              })),
            })),
          }
        )
      }

      return { previousData }
    },
    onError: (_err, _id, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['services', 'infinite'], context.previousData)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['serviceAssignments'] })
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}
