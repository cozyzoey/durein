import { Filter } from 'lucide-react'

import { Button } from '@/shared/ui/button'

interface CalendarHeaderProps {
  onToday: () => void
  onOpenFilter: () => void
  filterCount: number
}

export function CalendarHeader({
  onToday,
  onOpenFilter,
  filterCount,
}: CalendarHeaderProps) {
  return (
    <div className="mb-4 flex items-center justify-between px-4">
      <div className="flex items-center gap-3">
        <h1 className="text-[22px] font-bold text-slate-800">예배 섬김표</h1>
        <Button variant="edit" onClick={onToday}>
          오늘
        </Button>
      </div>
      <Button
        variant="edit"
        onClick={onOpenFilter}
        className="relative flex items-center gap-1"
      >
        <Filter size={16} />
        담당자 필터
        {filterCount > 0 && (
          <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-base text-white">
            {filterCount}
          </span>
        )}
      </Button>
    </div>
  )
}
