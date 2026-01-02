import { useEffect, useMemo, useRef, useState } from 'react'

import { useInfiniteServices } from '@/features/service/api/use-services'
import { CalendarHeader } from '@/widgets/service-calendar/ui/calendar-header'
import { MemberFilterModal } from '@/widgets/service-calendar/ui/member-filter-modal'
import { ServiceTable } from '@/widgets/service-table/ui/service-table'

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

export function WorshipServicePage() {
  const [selectedMembers, setSelectedMembers] =
    useState<string[]>(parseFilterFromUrl)
  const [showFilterModal, setShowFilterModal] = useState(false)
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

  function handleSelectedMembersChange(members: string[]) {
    setSelectedMembers(members)
    updateUrlFilter(members)
  }

  const services = useMemo(() => {
    if (!data?.pages) return []
    return data.pages.flatMap((page) => page.services)
  }, [data])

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

  function handleToday() {
    // TODO: 오늘 날짜로 스크롤 구현
  }

  return (
    <div className="flex h-dvh flex-col">
      <div className="shrink-0 pt-6">
        <div className="mx-auto">
          <CalendarHeader
            onToday={handleToday}
            onOpenFilter={() => setShowFilterModal(true)}
            filterCount={selectedMembers.length}
          />
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="no-scrollbar min-h-0 flex-1 overflow-auto px-4 pb-4"
      >
        <ServiceTable services={services} isLoading={isLoading} />
      </div>

      <MemberFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        selectedMembers={selectedMembers}
        onSelectedMembersChange={handleSelectedMembersChange}
      />
    </div>
  )
}
