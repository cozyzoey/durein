import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'

import type { ServiceWithDetails } from '@/entities/service/model/types'
import {
  useDeleteService,
  useInfiniteServices,
} from '@/features/service/api/use-services'
import { ConfirmModal } from '@/shared/ui/confirm-modal'
import { CalendarHeader } from '@/widgets/service-calendar/ui/calendar-header'
import { DayCard } from '@/widgets/service-calendar/ui/day-card'
import { MemberFilterModal } from '@/widgets/service-calendar/ui/member-filter-modal'
import { ServiceCardContent } from '@/widgets/service-calendar/ui/service-card-content'
import { ServiceModal } from '@/widgets/service-calendar/ui/service-modal'
import { SpecialServiceModal } from '@/widgets/service-calendar/ui/special-service-modal'

function parseFilterFromUrl(): string[] {
  const params = new URLSearchParams(window.location.search)
  const filter = params.get('members')
  return filter ? filter.split(',') : []
}

function updateUrlFilter(members: string[]) {
  const params = new URLSearchParams(window.location.search)
  if (members.length > 0) {
    params.set('members', members.join(','))
  } else {
    params.delete('members')
  }
  const newUrl = params.toString()
    ? `${window.location.pathname}?${params.toString()}`
    : window.location.pathname
  window.history.replaceState(null, '', newUrl)
}

interface GroupedServices {
  date: Date
  dateStr: string
  year: number
  month: number
  services: ServiceWithDetails[]
}

interface MonthGroup {
  year: number
  month: number
  groups: GroupedServices[]
}

export function WorshipServicePage() {
  const [selectedMembers, setSelectedMembers] =
    useState<string[]>(parseFilterFromUrl)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [showSpecialModal, setShowSpecialModal] = useState(false)
  const [showFilterModal, setShowFilterModal] = useState(false)
  const [scrollToToday, setScrollToToday] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState<ServiceWithDetails | null>(
    null
  )
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const memberIds = useMemo(() => {
    return selectedMembers
      .filter((m) => m.startsWith('M-'))
      .map((m) => Number(m.slice(2)))
  }, [selectedMembers])

  const departmentIds = useMemo(() => {
    return selectedMembers
      .filter((m) => m.startsWith('D-'))
      .map((m) => Number(m.slice(2)))
  }, [selectedMembers])

  const {
    data,
    isLoading,
    fetchNextPage,
    fetchPreviousPage,
    hasNextPage,
    hasPreviousPage,
    isFetchingNextPage,
    isFetchingPreviousPage,
  } = useInfiniteServices(
    1,
    3,
    memberIds.length > 0 ? memberIds : undefined,
    departmentIds.length > 0 ? departmentIds : undefined
  )
  const deleteService = useDeleteService()

  function handleSelectedMembersChange(members: string[]) {
    setSelectedMembers(members)
    updateUrlFilter(members)
    setScrollToToday(true)
  }

  const services = useMemo(() => {
    if (!data?.pages) return []
    return data.pages.flatMap((page) => page.services)
  }, [data])

  const groupedByDate = useMemo(() => {
    const groups: Record<string, GroupedServices> = {}

    for (const service of services) {
      const dateStr = service.service_date
      if (!groups[dateStr]) {
        const [y, m, d] = dateStr.split('-').map(Number)
        groups[dateStr] = {
          date: new Date(y, m - 1, d),
          dateStr,
          year: y,
          month: m,
          services: [],
        }
      }
      groups[dateStr].services.push(service)
    }

    return Object.values(groups).sort(
      (a, b) => a.date.getTime() - b.date.getTime()
    )
  }, [services])

  const monthGroups = useMemo(() => {
    const months: MonthGroup[] = []
    let currentYearMonth = ''

    for (const group of groupedByDate) {
      const yearMonth = `${group.year}-${group.month}`
      if (yearMonth !== currentYearMonth) {
        currentYearMonth = yearMonth
        months.push({ year: group.year, month: group.month, groups: [] })
      }
      months[months.length - 1].groups.push(group)
    }

    return months
  }, [groupedByDate])

  const todayStr = useMemo(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }, [])

  const closestFutureIndex = useMemo(() => {
    const now = new Date()
    const todayTime = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime()
    const idx = groupedByDate.findIndex(
      (group) => group.date.getTime() >= todayTime
    )
    return idx >= 0 ? idx : groupedByDate.length - 1
  }, [groupedByDate])

  useEffect(() => {
    if (scrollToToday && !isLoading && groupedByDate.length > 0) {
      const container = scrollContainerRef.current
      if (container && closestFutureIndex >= 0) {
        const cards = container.querySelectorAll('[data-day-card]')
        const targetCard = cards[closestFutureIndex] as HTMLElement
        if (targetCard) {
          const cardLeft = targetCard.offsetLeft
          container.scrollLeft = cardLeft - 16
        }
      }
      setScrollToToday(false)
    }
  }, [scrollToToday, isLoading, groupedByDate, closestFutureIndex])

  useEffect(() => {
    if (isLoading) return

    const container = scrollContainerRef.current
    if (!container) return

    let accumulatedDelta = 0
    let rafId: number | null = null

    function applyScroll() {
      if (container && accumulatedDelta !== 0) {
        container.scrollLeft += accumulatedDelta
        accumulatedDelta = 0
      }
      rafId = null
    }

    function handleWheel(e: WheelEvent) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault()
        accumulatedDelta += e.deltaY

        if (rafId === null) {
          rafId = requestAnimationFrame(applyScroll)
        }
      }
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      container.removeEventListener('wheel', handleWheel)
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
    }
  }, [isLoading])

  useEffect(() => {
    if (isLoading) return

    const container = scrollContainerRef.current
    if (!container) return

    function handleScroll() {
      if (!container) return

      const { scrollLeft, scrollWidth, clientWidth } = container
      const scrollRight = scrollWidth - clientWidth - scrollLeft

      if (scrollRight < 500 && hasNextPage && !isFetchingNextPage) {
        fetchNextPage()
      }

      if (scrollLeft < 500 && hasPreviousPage && !isFetchingPreviousPage) {
        const prevScrollWidth = container.scrollWidth
        fetchPreviousPage().then(() => {
          requestAnimationFrame(() => {
            const newScrollWidth = container.scrollWidth
            const diff = newScrollWidth - prevScrollWidth
            container.scrollLeft += diff
          })
        })
      }
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    return () => container.removeEventListener('scroll', handleScroll)
  }, [
    isLoading,
    hasNextPage,
    hasPreviousPage,
    isFetchingNextPage,
    isFetchingPreviousPage,
    fetchNextPage,
    fetchPreviousPage,
  ])

  const handleToday = useCallback(() => {
    setScrollToToday(true)
  }, [])

  async function handleDeleteSpecialService() {
    if (!deleteTarget) return

    try {
      await deleteService.mutateAsync(deleteTarget.id)
      toast.success('특별예배를 삭제했어요')
      setDeleteTarget(null)
    } catch {
      toast.error('삭제에 실패했어요')
    }
  }

  function getServiceName(service: ServiceWithDetails): string {
    return service.title || service.service_type?.name || '예배'
  }

  function formatTime(time: string): string {
    return time.slice(0, 5)
  }

  function getRolesWithAssignees(service: ServiceWithDetails) {
    if (service.category === 'SPECIAL') {
      return service.assignments.map((assignment) => ({
        roleName: assignment.role_type?.name ?? '',
        assigneeName: assignment.member?.name ?? null,
        isRequired: true,
      }))
    }

    const roles = service.service_type?.roles ?? []
    return roles
      .sort((a, b) => a.display_order - b.display_order)
      .map((role) => {
        const roleAssignments = service.assignments.filter(
          (a) => a.role_type_id === role.role_type_id
        )

        let assigneeName: string | null = null
        if (roleAssignments.length > 0) {
          const names = roleAssignments
            .map((a) => {
              if (a.assignee_type === 'DEPARTMENT' && a.department_id) {
                return a.department?.name ?? null
              }
              return a.member?.name ?? null
            })
            .filter(Boolean)
          assigneeName = names.length > 0 ? names.join(', ') : null
        }

        return {
          roleName: role.role_type?.name ?? '',
          assigneeName,
          isRequired: role.is_required,
        }
      })
      .filter((role) => role.isRequired || role.assigneeName !== null)
  }

  return (
    <div className="flex h-dvh flex-col">
      <div className="shrink-0 pt-6">
        <div className="mx-auto">
          <CalendarHeader
            onToday={handleToday}
            onAddSpecial={() => setShowSpecialModal(true)}
            onOpenFilter={() => setShowFilterModal(true)}
            filterCount={selectedMembers.length}
          />
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="no-scrollbar flex min-h-0 flex-1 gap-4 overflow-x-auto px-4 pb-4"
      >
        {isLoading ? (
          <>
            <div className="flex h-full shrink-0 animate-pulse flex-col">
              <div className="mb-2 w-fit shrink-0">
                <div className="h-8 w-20 rounded-lg bg-slate-300" />
              </div>
              <div className="flex min-h-0 flex-1 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="flex max-h-[530px] w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl bg-white shadow-md"
                  >
                    <div className="flex shrink-0 items-center justify-between bg-slate-100 px-4 py-3.5">
                      <div className="flex items-baseline gap-2">
                        <div className="h-8 w-10 rounded bg-slate-200" />
                        <div className="h-5 w-12 rounded bg-slate-200" />
                      </div>
                      <div className="size-7 rounded bg-slate-200" />
                    </div>
                    <div className="flex-1 space-y-3 p-4">
                      <div className="space-y-2">
                        <div className="h-5 w-24 rounded bg-slate-100" />
                        <div className="h-4 w-full rounded bg-slate-100" />
                        <div className="h-4 w-3/4 rounded bg-slate-100" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-5 w-20 rounded bg-slate-100" />
                        <div className="h-4 w-full rounded bg-slate-100" />
                        <div className="h-4 w-2/3 rounded bg-slate-100" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {monthGroups.map((monthGroup) => (
              <div
                key={`${monthGroup.year}-${monthGroup.month}`}
                className="flex h-full shrink-0 flex-col"
              >
                <div className="sticky left-0 z-10 mb-2 w-fit shrink-0">
                  <div className="rounded-lg bg-slate-800 px-3 py-1.5 text-base font-bold text-white shadow-lg">
                    {String(monthGroup.year).slice(2)}년 {monthGroup.month}월
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 gap-4">
                  {monthGroup.groups.map((group) => (
                    <DayCard
                      key={group.dateStr}
                      date={group.date}
                      isToday={group.dateStr === todayStr}
                      hasRegularService={group.services.some(
                        (s) => s.category === 'REGULAR'
                      )}
                      onEdit={() => setSelectedDate(group.date)}
                      data-day-card
                    >
                      {group.services.map((service) => (
                        <ServiceCardContent
                          key={service.id}
                          serviceName={getServiceName(service)}
                          serviceTime={formatTime(service.service_time)}
                          roles={getRolesWithAssignees(service)}
                          memo={service.memo ?? undefined}
                          onDelete={
                            service.category === 'SPECIAL'
                              ? () => setDeleteTarget(service)
                              : undefined
                          }
                        />
                      ))}
                    </DayCard>
                  ))}
                </div>
              </div>
            ))}

            {groupedByDate.length === 0 && (
              <div className="flex flex-1 items-center justify-center py-10 text-slate-400">
                {selectedMembers.length > 0
                  ? '선택한 담당자가 포함된 예배가 없습니다'
                  : '예배 일정이 없습니다'}
              </div>
            )}
          </>
        )}
      </div>

      {selectedDate && (
        <ServiceModal
          isOpen={!!selectedDate}
          onClose={() => setSelectedDate(null)}
          date={selectedDate}
          services={
            groupedByDate.find(
              (g) =>
                g.dateStr ===
                `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`
            )?.services ?? []
          }
        />
      )}

      <SpecialServiceModal
        isOpen={showSpecialModal}
        onClose={() => setShowSpecialModal(false)}
      />

      <MemberFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        selectedMembers={selectedMembers}
        onSelectedMembersChange={handleSelectedMembersChange}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteSpecialService}
        title="특별예배 삭제"
        message={
          deleteTarget ? `"${deleteTarget.title}"을(를) 삭제하시겠습니까?` : ''
        }
        confirmText="삭제"
        isLoading={deleteService.isPending}
      />
    </div>
  )
}
