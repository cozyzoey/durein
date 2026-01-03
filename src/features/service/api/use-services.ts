import { useQuery } from '@tanstack/react-query'

import { serviceQueries } from '@/entities/service/api/queries'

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

export function useClosestFutureService() {
  return useQuery({
    queryKey: ['services', 'closest-future'],
    queryFn: () => serviceQueries.getClosestFutureService(),
    staleTime: 1000 * 60 * 5,
  })
}
