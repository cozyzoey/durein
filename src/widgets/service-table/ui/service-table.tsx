import { useEffect, useMemo, useRef, useState } from 'react'

import type { ServiceWithDetails } from '@/entities/service/model/types'
import { 예배코드 } from '@/entities/service-type/model/types'
import { cn } from '@/shared/lib'

interface ServiceColumn {
  service: ServiceWithDetails
  label: string
  dateLabel: string
  isHoliday: boolean
  isFriday: boolean
  isWeekStart: boolean
}

interface RoleRow {
  roleTypeId: number
  roleName: string
  displayOrder: number
}

interface ServiceTableProps {
  services: ServiceWithDetails[]
  isLoading?: boolean
  filteredServiceIds?: Set<number> | null
  highlightMemberIds?: number[]
  onTodayRef?: (scrollToToday: () => void) => void
}

const SKELETON_ROWS = 10
const COL_WIDTH = 82
const FIRST_COL_WIDTH = 80

const SERVICE_TYPE_SHORT_LABELS: Record<string, string> = {
  [예배코드.주일낮예배]: '주일 낮',
  [예배코드.주일오후예배]: '주일 오후',
  [예배코드.금요심야기도]: '금요 심야',
  [예배코드.성탄예배]: '성탄',
  [예배코드.송구영신예배]: '송구영신',
}

function formatDateLabel(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number)
  return `${m}/${d}`
}

export function ServiceTable({
  services,
  isLoading,
  filteredServiceIds,
  highlightMemberIds = [],
  onTodayRef,
}: ServiceTableProps) {
  const hasFilter =
    filteredServiceIds !== null && filteredServiceIds !== undefined

  const serviceColumns = useMemo(() => {
    const columns: ServiceColumn[] = []

    const servicesToProcess = hasFilter
      ? services.filter((s) => filteredServiceIds.has(s.id))
      : services

    const sortedServices = [...servicesToProcess].sort((a, b) => {
      const dateCompare = a.service_date.localeCompare(b.service_date)
      if (dateCompare !== 0) return dateCompare
      const aTypeOrder =
        a.service_type?.code === 예배코드.금요심야기도
          ? 0
          : a.service_type?.code === 예배코드.주일낮예배
            ? 1
            : 2
      const bTypeOrder =
        b.service_type?.code === 예배코드.금요심야기도
          ? 0
          : b.service_type?.code === 예배코드.주일낮예배
            ? 1
            : 2
      return aTypeOrder - bTypeOrder
    })

    for (const service of sortedServices) {
      const typeCode = service.service_type?.code ?? ''
      const shortLabel = SERVICE_TYPE_SHORT_LABELS[typeCode] ?? typeCode
      const dateLabel = formatDateLabel(service.service_date)
      const isHoliday =
        typeCode === 예배코드.주일낮예배 || typeCode === 예배코드.주일오후예배
      const isFriday = typeCode === 예배코드.금요심야기도
      const isWeekStart = typeCode === 예배코드.주일낮예배

      columns.push({
        service,
        label: shortLabel,
        dateLabel,
        isHoliday,
        isFriday,
        isWeekStart,
      })
    }

    return columns
  }, [services, hasFilter, filteredServiceIds])

  const roleRows = useMemo(() => {
    const rolesMap = new Map<number, RoleRow>()

    for (const service of services) {
      if (service.service_type?.roles) {
        for (const role of service.service_type.roles) {
          if (!rolesMap.has(role.role_type_id)) {
            rolesMap.set(role.role_type_id, {
              roleTypeId: role.role_type_id,
              roleName: role.role_type?.name ?? '',
              displayOrder: role.role_type?.display_order ?? 999,
            })
          }
        }
      }
    }

    return Array.from(rolesMap.values()).sort(
      (a, b) => a.displayOrder - b.displayOrder
    )
  }, [services])

  const containerRef = useRef<HTMLDivElement>(null)
  const initialScrollIndexRef = useRef<number | null>(null)

  const todayTargetIndex = useMemo(() => {
    if (serviceColumns.length === 0) return 0
    const today = new Date().toISOString().split('T')[0]
    const idx = serviceColumns.findIndex(
      (col) => col.service.service_date >= today
    )
    return idx === -1 ? serviceColumns.length - 1 : idx
  }, [serviceColumns])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    function handleWheel(e: WheelEvent) {
      if (!container) return
      e.preventDefault()
      container.scrollLeft += e.deltaY || e.deltaX
    }

    window.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      window.removeEventListener('wheel', handleWheel)
    }
  }, [serviceColumns.length])

  useEffect(() => {
    const container = containerRef.current
    if (!container || serviceColumns.length === 0) return
    if (initialScrollIndexRef.current !== null) return

    initialScrollIndexRef.current = todayTargetIndex
    const scrollPosition = todayTargetIndex * COL_WIDTH
    container.scrollLeft = scrollPosition
  }, [serviceColumns.length, todayTargetIndex])

  useEffect(() => {
    if (!onTodayRef) return

    function scrollToToday() {
      const container = containerRef.current
      if (!container || initialScrollIndexRef.current === null) return
      const scrollPosition = initialScrollIndexRef.current * COL_WIDTH
      container.scrollTo({ left: scrollPosition, behavior: 'instant' })
    }

    onTodayRef(scrollToToday)
  }, [onTodayRef])

  function getAssigneeInfo(
    service: ServiceWithDetails,
    roleTypeId: number
  ): Array<{ name: string; highlight: boolean }> {
    const assignments = service.assignments.filter(
      (a) => a.role_type_id === roleTypeId
    )

    if (assignments.length === 0) return []

    return assignments
      .map((a) => {
        if (a.assignee_type === 'DEPARTMENT' && a.department_id) {
          const name = a.department?.label ?? a.department?.name ?? null
          if (!name) return null
          return { name, highlight: false }
        }
        const name = a.member?.name ?? null
        if (!name) return null
        const highlight = a.member_id
          ? highlightMemberIds.includes(a.member_id)
          : false
        return { name, highlight }
      })
      .filter(
        (item): item is { name: string; highlight: boolean } => item !== null
      )
  }

  const [skeletonCols, setSkeletonCols] = useState(5)

  useEffect(() => {
    function updateSkeletonCols() {
      const availableWidth = window.innerWidth - FIRST_COL_WIDTH
      const cols = Math.max(1, Math.ceil(availableWidth / COL_WIDTH))
      setSkeletonCols(cols)
    }

    updateSkeletonCols()
    window.addEventListener('resize', updateSkeletonCols)
    return () => window.removeEventListener('resize', updateSkeletonCols)
  }, [])

  if (isLoading) {
    return (
      <div className="relative h-fit max-h-full">
        <div className="h-full overflow-hidden">
          <table
            className="border-separate border-spacing-0 text-base whitespace-nowrap"
            style={{ minWidth: 'max-content' }}
          >
            <thead>
              <tr>
                <th
                  className="sticky left-0 z-20 h-[52px] w-[80px] border-b-2 border-slate-300 bg-white px-3 py-2"
                  style={{ transform: 'translateZ(0)' }}
                >
                  <div className="h-4 w-10 animate-pulse rounded bg-slate-200" />
                </th>
                {Array.from({ length: skeletonCols }).map((_, idx) => (
                  <th
                    key={idx}
                    className={cn(
                      'h-[52px] w-[82px] border-b-2 border-b-slate-300 bg-white px-2 py-2',
                      idx < skeletonCols - 1 && 'border-r border-r-slate-100'
                    )}
                  >
                    <div className="mx-auto h-4 w-14 animate-pulse rounded bg-slate-200" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: SKELETON_ROWS }).map((_, rowIdx) => (
                <tr key={rowIdx}>
                  <td
                    className={cn(
                      'sticky left-0 z-10 h-[52px] w-[80px] bg-slate-50 px-3 py-2',
                      rowIdx < SKELETON_ROWS - 1 && 'border-b border-slate-100'
                    )}
                    style={{ transform: 'translateZ(0)' }}
                  >
                    <div className="h-4 w-12 animate-pulse rounded bg-slate-200" />
                  </td>
                  {Array.from({ length: skeletonCols }).map((_, colIdx) => (
                    <td
                      key={colIdx}
                      className={cn(
                        'h-[52px] w-[82px] bg-white px-2 py-2',
                        colIdx < skeletonCols - 1 &&
                          'border-r border-r-slate-100',
                        rowIdx < SKELETON_ROWS - 1 &&
                          'border-b border-b-slate-100'
                      )}
                    >
                      <div className="mx-auto h-4 w-10 animate-pulse rounded bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div
          className="pointer-events-none absolute top-0 left-0 z-30 h-full w-[80px]"
          style={{
            boxShadow: '4px 0 8px -4px rgba(0,0,0,0.15)',
          }}
        />
      </div>
    )
  }

  if (serviceColumns.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-base text-slate-400">예배 일정이 없습니다</div>
      </div>
    )
  }

  return (
    <div className="relative h-fit max-h-full">
      <div
        ref={containerRef}
        className="h-full overflow-x-auto overflow-y-auto"
      >
        <table
          className="border-separate border-spacing-0 text-base whitespace-nowrap"
          style={{ minWidth: 'max-content' }}
        >
          <thead>
            <tr>
              <th className="sticky left-0 z-20 w-[80px] border-b-2 border-slate-300 bg-white px-3 py-1 text-left align-bottom font-bold">
                2026
              </th>
              {serviceColumns.map((col, idx) => (
                <th
                  key={`header-${col.service.id}`}
                  className={cn(
                    'w-[82px] border-b-2 border-b-slate-300 p-1 text-center text-sm font-semibold',
                    col.isHoliday
                      ? 'bg-amber-50'
                      : col.isFriday
                        ? 'bg-blue-50'
                        : 'bg-white',
                    idx < serviceColumns.length - 1 &&
                      'border-r border-r-slate-300'
                  )}
                >
                  <div
                    className={cn(
                      'flex flex-col',
                      col.isHoliday && 'text-amber-600',
                      col.isFriday && 'text-blue-600'
                    )}
                  >
                    <span>{col.dateLabel}</span>
                    <span className="font-normal">{col.label}</span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roleRows.map((role, rowIdx) => (
              <tr key={role.roleTypeId}>
                <td
                  className={cn(
                    'sticky left-0 z-10 h-[52px] w-[80px] bg-white px-3 py-2 font-semibold text-slate-800',
                    rowIdx < roleRows.length - 1 && 'border-b border-slate-100'
                  )}
                >
                  {role.roleName}
                </td>
                {serviceColumns.map((col, colIdx) => {
                  const assignees = getAssigneeInfo(
                    col.service,
                    role.roleTypeId
                  )
                  const hasRole = col.service.service_type?.roles?.some(
                    (r) => r.role_type_id === role.roleTypeId
                  )

                  const bgClass = !hasRole
                    ? 'bg-[radial-gradient(circle,rgb(241,245,249)_1px,white_1px)] bg-size-[12px_12px]'
                    : 'bg-white'

                  return (
                    <td
                      key={`${role.roleTypeId}-${col.service.id}`}
                      className={cn(
                        'h-[52px] w-[82px] px-2 py-2 text-center',
                        colIdx < serviceColumns.length - 1 &&
                          'border-r border-r-slate-300',
                        rowIdx < roleRows.length - 1 &&
                          'border-b border-b-slate-100',
                        bgClass,
                        !hasRole
                          ? 'text-slate-300'
                          : assignees.length > 0
                            ? 'text-slate-800'
                            : 'text-slate-300'
                      )}
                    >
                      {!hasRole
                        ? ''
                        : assignees.length > 0
                          ? assignees.map((a, i) => (
                              <span key={i}>
                                {i > 0 && ', '}
                                <span
                                  className={cn(
                                    a.highlight &&
                                      'rounded bg-indigo-100 px-0.5 font-medium text-indigo-700'
                                  )}
                                >
                                  {a.name}
                                </span>
                              </span>
                            ))
                          : '-'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div
        className="pointer-events-none absolute top-0 left-0 z-30 h-full w-[80px]"
        style={{
          boxShadow: '4px 0 8px -4px rgba(0,0,0,0.15)',
        }}
      />
    </div>
  )
}
