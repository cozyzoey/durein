import { supabase } from '@/shared/lib/supabase'

import type { Service, ServiceWithDetails } from '../model/types'

export const serviceQueries = {
  getByMonth: async (year: number, month: number): Promise<Service[]> => {
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const endDate = new Date(year, month + 1, 0)
    const endDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .gte('service_date', startDate)
      .lte('service_date', endDateStr)
      .order('service_date')
      .order('service_time')

    if (error) throw error
    return data
  },

  getByMonthWithDetails: async (
    year: number,
    month: number
  ): Promise<ServiceWithDetails[]> => {
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const endDate = new Date(year, month + 1, 0)
    const endDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`

    const { data, error } = await supabase
      .from('services')
      .select(
        `
        *,
        service_type:service_types(
          *,
          roles:service_type_roles(
            *,
            role_type:service_role_types(*)
          )
        ),
        assignments:service_assignments(
          *,
          role_type:service_role_types(*),
          member:members(*),
          department:departments(*)
        )
      `
      )
      .gte('service_date', startDate)
      .lte('service_date', endDateStr)
      .order('service_date')
      .order('service_time')

    if (error) throw error
    return data as ServiceWithDetails[]
  },

  getByYearWithDetails: async (year: number): Promise<ServiceWithDetails[]> => {
    const startDate = `${year}-01-01`
    const endDate = `${year}-12-31`

    const { data, error } = await supabase
      .from('services')
      .select(
        `
        *,
        service_type:service_types(
          *,
          roles:service_type_roles(
            *,
            role_type:service_role_types(*),
            eligible_assignees:service_role_eligible_assignees(
              *,
              member:members(*)
            )
          )
        ),
        assignments:service_assignments(
          *,
          role_type:service_role_types(*),
          member:members(*),
          department:departments(*)
        )
      `
      )
      .gte('service_date', startDate)
      .lte('service_date', endDate)
      .order('service_date')
      .order('service_time')

    if (error) throw error
    return data as ServiceWithDetails[]
  },

  getByDateRange: async (
    startDate: string,
    endDate: string,
    memberIds?: number[],
    departmentIds?: number[]
  ): Promise<ServiceWithDetails[]> => {
    let query = supabase
      .from('services')
      .select(
        `
        *,
        service_type:service_types(
          *,
          roles:service_type_roles(
            *,
            role_type:service_role_types(*),
            eligible_assignees:service_role_eligible_assignees(
              *,
              member:members(*)
            )
          )
        ),
        assignments:service_assignments(
          *,
          role_type:service_role_types(*),
          member:members(*),
          department:departments(*)
        )
      `
      )
      .gte('service_date', startDate)
      .lte('service_date', endDate)

    const hasMemberFilter = memberIds && memberIds.length > 0
    const hasDepartmentFilter = departmentIds && departmentIds.length > 0

    if (hasMemberFilter || hasDepartmentFilter) {
      const serviceIdSets: Set<number>[] = []

      if (hasMemberFilter) {
        const { data: memberServiceIds, error: memberError } = await supabase
          .from('service_assignments')
          .select('service_id')
          .in('member_id', memberIds)

        if (memberError) throw memberError
        serviceIdSets.push(new Set(memberServiceIds.map((s) => s.service_id)))
      }

      if (hasDepartmentFilter) {
        const { data: deptServiceIds, error: deptError } = await supabase
          .from('service_assignments')
          .select('service_id')
          .in('department_id', departmentIds)

        if (deptError) throw deptError
        serviceIdSets.push(new Set(deptServiceIds.map((s) => s.service_id)))
      }

      const allServiceIds = new Set<number>()
      for (const set of serviceIdSets) {
        for (const id of set) {
          allServiceIds.add(id)
        }
      }

      if (allServiceIds.size === 0) {
        return []
      }
      query = query.in('id', [...allServiceIds])
    }

    const { data, error } = await query
      .order('service_date')
      .order('service_time')

    if (error) throw error
    return data as ServiceWithDetails[]
  },

  getClosestFutureService: async (): Promise<Service | null> => {
    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .gte('service_date', todayStr)
      .order('service_date')
      .order('service_time')
      .limit(1)
      .single()

    if (error && error.code !== 'PGRST116') throw error
    return data
  },
}
