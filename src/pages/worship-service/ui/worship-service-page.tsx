import { useCallback, useMemo, useRef, useState } from 'react'

import { useMembers } from '@/features/member/api/use-members'
import { useYearServicesWithDetails } from '@/features/service/api/use-services'
import { CalendarHeader } from '@/widgets/service-calendar/ui/calendar-header'
import { MemberFilterModal } from '@/widgets/service-calendar/ui/member-filter-modal'
import { ServiceTable } from '@/widgets/service-table/ui/service-table'

function parseFilterFromUrl(): number | null {
  const params = new URLSearchParams(window.location.search)
  const filter = params.get('member')
  return filter ? Number(filter) : null
}

function updateUrlFilter(memberId: number | null) {
  const params = new URLSearchParams(window.location.search)
  if (memberId) {
    params.set('member', String(memberId))
  } else {
    params.delete('member')
  }
  const newUrl = params.toString()
    ? `${window.location.pathname}?${params.toString()}`
    : window.location.pathname
  window.history.replaceState(null, '', newUrl)
}

export function WorshipServicePage() {
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(
    parseFilterFromUrl
  )
  const [showFilterModal, setShowFilterModal] = useState(false)
  const scrollToTodayRef = useRef<(() => void) | null>(null)

  const { data: allServices = [], isLoading } = useYearServicesWithDetails(2026)
  const { data: members = [] } = useMembers()

  const filterName = useMemo(() => {
    if (!selectedMemberId) return null
    return members.find((m) => m.id === selectedMemberId)?.name ?? null
  }, [selectedMemberId, members])

  function handleSelectedMemberChange(memberId: number | null) {
    setSelectedMemberId(memberId)
    updateUrlFilter(memberId)
  }

  function handleClearFilter() {
    setSelectedMemberId(null)
    updateUrlFilter(null)
  }

  const filteredServiceIds = useMemo(() => {
    if (!selectedMemberId) {
      return null
    }

    const ids = new Set<number>()
    for (const service of allServices) {
      for (const assignment of service.assignments) {
        if (assignment.member_id === selectedMemberId) {
          ids.add(service.id)
          break
        }
      }
    }
    return ids
  }, [allServices, selectedMemberId])

  function handleToday() {
    scrollToTodayRef.current?.()
  }

  const handleTodayRef = useCallback((scrollFn: () => void) => {
    scrollToTodayRef.current = scrollFn
  }, [])

  return (
    <div className="flex h-dvh flex-col">
      <div className="shrink-0 pt-6">
        <div className="mx-auto">
          <CalendarHeader
            onToday={handleToday}
            onOpenFilter={() => setShowFilterModal(true)}
            filterName={filterName}
            onClearFilter={handleClearFilter}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 pb-4">
        <ServiceTable
          services={allServices}
          isLoading={isLoading}
          filteredServiceIds={filteredServiceIds}
          highlightMemberIds={selectedMemberId ? [selectedMemberId] : []}
          onTodayRef={handleTodayRef}
        />
      </div>

      <MemberFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        selectedMember={selectedMemberId}
        onSelectedMemberChange={handleSelectedMemberChange}
      />
    </div>
  )
}
