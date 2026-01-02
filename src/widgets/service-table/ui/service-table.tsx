import { Fragment, useMemo } from 'react'

import type { ServiceWithDetails } from '@/entities/service/model/types'
import { 예배코드 } from '@/entities/service-type/model/types'
import { cn } from '@/shared/lib'

interface WeekColumn {
  weekLabel: string
  sundayDate: Date
  sundayDateStr: string
  fridayDate: Date
  fridayDateStr: string
}

interface ServiceTableProps {
  services: ServiceWithDetails[]
  isLoading?: boolean
}

const SERVICE_TYPE_ORDER = [
  예배코드.주일낮예배,
  예배코드.주일오후예배,
  예배코드.금요심야기도,
] as const

const SERVICE_TYPE_LABELS: Record<string, string> = {
  [예배코드.주일낮예배]: '낮예배',
  [예배코드.주일오후예배]: '오후예배',
  [예배코드.금요심야기도]: '금요심야',
}

function formatMonthDay(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function getWeekNumber(date: Date): number {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1)
  const firstSunday = new Date(firstDay)
  firstSunday.setDate(firstDay.getDate() + ((7 - firstDay.getDay()) % 7))

  if (date < firstSunday) {
    return 1
  }

  const diffTime = date.getTime() - firstSunday.getTime()
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
  return Math.floor(diffDays / 7) + 1
}

export function ServiceTable({ services, isLoading }: ServiceTableProps) {
  const weekColumns = useMemo(() => {
    const weeks: WeekColumn[] = []
    const seenWeeks = new Set<string>()

    const sortedServices = [...services].sort(
      (a, b) =>
        new Date(a.service_date).getTime() - new Date(b.service_date).getTime()
    )

    for (const service of sortedServices) {
      const [y, m, d] = service.service_date.split('-').map(Number)
      const date = new Date(y, m - 1, d)
      const dayOfWeek = date.getDay()

      let sundayDate: Date
      if (dayOfWeek === 0) {
        sundayDate = date
      } else if (dayOfWeek === 5) {
        sundayDate = new Date(date)
        sundayDate.setDate(date.getDate() + 2)
      } else {
        continue
      }

      const weekKey = `${sundayDate.getFullYear()}-${sundayDate.getMonth()}-${getWeekNumber(sundayDate)}`
      if (seenWeeks.has(weekKey)) continue
      seenWeeks.add(weekKey)

      const fridayDate = new Date(sundayDate)
      fridayDate.setDate(sundayDate.getDate() + 5)

      const weekNum = getWeekNumber(sundayDate)
      const monthLabel = `${sundayDate.getMonth() + 1}월`

      weeks.push({
        weekLabel: `${monthLabel} ${weekNum}주`,
        sundayDate,
        sundayDateStr: `${sundayDate.getFullYear()}-${String(sundayDate.getMonth() + 1).padStart(2, '0')}-${String(sundayDate.getDate()).padStart(2, '0')}`,
        fridayDate,
        fridayDateStr: `${fridayDate.getFullYear()}-${String(fridayDate.getMonth() + 1).padStart(2, '0')}-${String(fridayDate.getDate()).padStart(2, '0')}`,
      })
    }

    return weeks
  }, [services])

  const servicesByDateAndType = useMemo(() => {
    const map: Record<string, ServiceWithDetails> = {}
    for (const service of services) {
      const key = `${service.service_date}-${service.service_type?.code}`
      map[key] = service
    }
    return map
  }, [services])

  const rolesByServiceType = useMemo(() => {
    const rolesMap: Record<
      string,
      Array<{ roleTypeId: number; roleName: string }>
    > = {}

    for (const serviceTypeCode of SERVICE_TYPE_ORDER) {
      const service = services.find(
        (s) => s.service_type?.code === serviceTypeCode
      )
      if (service?.service_type?.roles) {
        rolesMap[serviceTypeCode] = service.service_type.roles
          .sort((a, b) => a.display_order - b.display_order)
          .map((role) => ({
            roleTypeId: role.role_type_id,
            roleName: role.role_type?.name ?? '',
          }))
      }
    }

    return rolesMap
  }, [services])

  function getAssigneeName(
    service: ServiceWithDetails | undefined,
    roleTypeId: number
  ): string {
    if (!service) return ''

    const assignments = service.assignments.filter(
      (a) => a.role_type_id === roleTypeId
    )

    if (assignments.length === 0) return ''

    const names = assignments
      .map((a) => {
        if (a.assignee_type === 'DEPARTMENT' && a.department_id) {
          return a.department?.name ?? null
        }
        return a.member?.name ?? null
      })
      .filter(Boolean)

    return names.join(', ')
  }

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-slate-400">로딩 중...</div>
      </div>
    )
  }

  if (weekColumns.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-slate-400">예배 일정이 없습니다</div>
      </div>
    )
  }

  return (
    <div className="relative h-full overflow-auto">
      <table className="w-max border-collapse text-[13px]">
        <thead>
          <tr>
            <th className="sticky left-0 z-20 min-w-[72px] border-b border-r border-slate-200 bg-slate-100 px-2 py-1 text-left font-semibold text-slate-700" />
            {weekColumns.map((week) => (
              <th
                key={week.weekLabel}
                className="min-w-[72px] border-b border-slate-200 bg-slate-100 px-2 py-1 text-center font-semibold text-slate-700"
              >
                {week.weekLabel}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SERVICE_TYPE_ORDER.map((serviceTypeCode) => {
            const roles = rolesByServiceType[serviceTypeCode] ?? []
            const serviceLabel = SERVICE_TYPE_LABELS[serviceTypeCode]

            return (
              <Fragment key={serviceTypeCode}>
                <tr>
                  <td className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-800 px-2 py-1 font-bold text-white">
                    {serviceLabel}
                  </td>
                  {weekColumns.map((week) => {
                    const date =
                      serviceTypeCode === 예배코드.금요심야기도
                        ? week.fridayDate
                        : week.sundayDate

                    return (
                      <td
                        key={`${serviceTypeCode}-date-${week.weekLabel}`}
                        className="border-b border-slate-200 bg-slate-50 px-2 py-1 text-center text-slate-500"
                      >
                        {formatMonthDay(date)}
                      </td>
                    )
                  })}
                </tr>
                {roles.map((role, roleIdx) => (
                  <tr key={`${serviceTypeCode}-${role.roleTypeId}`}>
                    <td
                      className={cn(
                        'sticky left-0 z-10 border-r border-slate-200 bg-white px-2 py-1 text-slate-600',
                        roleIdx === roles.length - 1 && 'border-b-2'
                      )}
                    >
                      {role.roleName}
                    </td>
                    {weekColumns.map((week) => {
                      const dateStr =
                        serviceTypeCode === 예배코드.금요심야기도
                          ? week.fridayDateStr
                          : week.sundayDateStr
                      const service =
                        servicesByDateAndType[`${dateStr}-${serviceTypeCode}`]
                      const assigneeName = getAssigneeName(
                        service,
                        role.roleTypeId
                      )

                      return (
                        <td
                          key={`${serviceTypeCode}-${role.roleTypeId}-${week.weekLabel}`}
                          className={cn(
                            'px-2 py-1 text-center',
                            roleIdx === roles.length - 1 &&
                              'border-b-2 border-slate-200',
                            assigneeName ? 'text-slate-800' : 'text-slate-300'
                          )}
                        >
                          {assigneeName || '-'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
