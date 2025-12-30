import type { InfiniteData } from '@tanstack/react-query'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { serviceQueries } from '@/entities/service/api/queries'
import type {
  ServiceInsert,
  ServiceUpdate,
  ServiceWithDetails,
} from '@/entities/service/model/types'

function getMonthRange(baseDate: Date, offsetMonths: number) {
  const date = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth() + offsetMonths,
    1
  )
  const year = date.getFullYear()
  const month = date.getMonth()
  const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`
  const lastDay = new Date(year, month + 1, 0).getDate()
  const endDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return { startDate, endDate, year, month: month + 1 }
}

interface ServicePage {
  services: ServiceWithDetails[]
  year: number
  month: number
  pageParam: number
  initialLoadEnd?: number
}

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

export function useMultiYearServicesWithDetails(years: number[]) {
  return useQuery({
    queryKey: ['services', 'details', 'years', years],
    queryFn: async () => {
      const results = await Promise.all(
        years.map((year) => serviceQueries.getByYearWithDetails(year))
      )
      return results.flat().sort((a, b) => {
        const dateA = new Date(a.service_date + 'T' + a.service_time)
        const dateB = new Date(b.service_date + 'T' + b.service_time)
        return dateA.getTime() - dateB.getTime()
      })
    },
  })
}

export function useInfiniteServices(
  initialMonthsBack = 1,
  initialMonthsForward = 3,
  memberIds?: number[],
  departmentIds?: number[]
) {
  const baseDate = new Date()

  return useInfiniteQuery<
    ServicePage,
    Error,
    InfiniteData<ServicePage, number>,
    (string | number[] | undefined)[],
    number
  >({
    queryKey: ['services', 'infinite', memberIds, departmentIds],
    queryFn: async ({ pageParam }) => {
      if (pageParam === -initialMonthsBack) {
        const allServices: ServiceWithDetails[] = []
        const pageInfos: Array<{ year: number; month: number }> = []

        for (let i = -initialMonthsBack; i <= initialMonthsForward; i++) {
          const { startDate, endDate, year, month } = getMonthRange(baseDate, i)
          const services = await serviceQueries.getByDateRange(
            startDate,
            endDate,
            memberIds,
            departmentIds
          )
          allServices.push(...services)
          pageInfos.push({ year, month })
        }

        return {
          services: allServices,
          year: pageInfos[0].year,
          month: pageInfos[0].month,
          pageParam,
          initialLoadEnd: initialMonthsForward,
        }
      }

      const { startDate, endDate, year, month } = getMonthRange(
        baseDate,
        pageParam
      )
      const services = await serviceQueries.getByDateRange(
        startDate,
        endDate,
        memberIds,
        departmentIds
      )
      return { services, year, month, pageParam }
    },
    initialPageParam: -initialMonthsBack,
    getNextPageParam: (lastPage) => {
      const maxOffset = initialMonthsForward + 12
      const currentEnd =
        'initialLoadEnd' in lastPage
          ? (lastPage.initialLoadEnd as number)
          : lastPage.pageParam
      if (currentEnd >= maxOffset) return undefined
      return currentEnd + 1
    },
    getPreviousPageParam: (firstPage) => {
      const minOffset = -(initialMonthsBack + 12)
      if (firstPage.pageParam <= minOffset) return undefined
      return firstPage.pageParam - 1
    },
    maxPages: 24,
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
    onMutate: async (newService) => {
      await queryClient.cancelQueries({ queryKey: ['services', 'infinite'] })
      const previousData = queryClient.getQueryData<
        InfiniteData<ServicePage, number>
      >(['services', 'infinite'])

      if (previousData && previousData.pages.length > 0) {
        const optimisticService: ServiceWithDetails = {
          id: Date.now(),
          service_type_id: newService.service_type_id,
          title: newService.title,
          service_date: newService.service_date,
          service_time: newService.service_time,
          category: newService.category,
          memo: newService.memo,
          status: newService.status,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          service_type: null,
          assignments: [],
        }

        const firstPage = previousData.pages[0]
        const updatedFirstPage = {
          ...firstPage,
          services: [...firstPage.services, optimisticService].sort((a, b) => {
            const dateA = new Date(a.service_date + 'T' + a.service_time)
            const dateB = new Date(b.service_date + 'T' + b.service_time)
            return dateA.getTime() - dateB.getTime()
          }),
        }

        queryClient.setQueryData<InfiniteData<ServicePage, number>>(
          ['services', 'infinite'],
          {
            ...previousData,
            pages: [updatedFirstPage, ...previousData.pages.slice(1)],
          }
        )
      }

      return { previousData }
    },
    onError: (_err, _newService, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['services', 'infinite'], context.previousData)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useUpdateService() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ServiceUpdate }) =>
      serviceQueries.update(id, data),
    onMutate: async ({ id, data }) => {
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
              services: page.services.map((service) =>
                service.id === id ? { ...service, ...data } : service
              ),
            })),
          }
        )
      }

      return { previousData }
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['services', 'infinite'], context.previousData)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}

export function useDeleteService() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => serviceQueries.delete(id),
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
              services: page.services.filter((service) => service.id !== id),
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
      queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })
}
