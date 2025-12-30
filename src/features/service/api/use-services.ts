import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { serviceQueries } from '@/entities/service/api/queries'
import type {
  ServiceInsert,
  ServiceUpdate,
} from '@/entities/service/model/types'

export function useServices(year: number, month: number) {
  return useQuery({
    queryKey: ['services', year, month],
    queryFn: () => serviceQueries.getByMonth(year, month),
  })
}

export function useServicesWithDetails(year: number, month: number) {
  return useQuery({
    queryKey: ['services', 'details', year, month],
    queryFn: () => serviceQueries.getByMonthWithDetails(year, month),
  })
}

export function useYearServicesWithDetails(year: number) {
  return useQuery({
    queryKey: ['services', 'details', 'year', year],
    queryFn: () => serviceQueries.getByYearWithDetails(year),
  })
}

export function useClosestFutureService() {
  return useQuery({
    queryKey: ['services', 'closest-future'],
    queryFn: () => serviceQueries.getClosestFutureService(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useCreateService() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (service: ServiceInsert) => serviceQueries.create(service),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useUpdateService() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ServiceUpdate }) =>
      serviceQueries.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}
