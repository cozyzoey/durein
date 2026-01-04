import { Filter, Navigation, X } from 'lucide-react'

import { Button } from '@/shared/ui/button'

interface CalendarHeaderProps {
  onToday: () => void
  onOpenFilter: () => void
  filterName: string | null
  onClearFilter: () => void
}

export function CalendarHeader({
  onToday,
  onOpenFilter,
  filterName,
  onClearFilter,
}: CalendarHeaderProps) {
  return (
    <div className="mb-4 flex items-center justify-between px-4">
      <h1 className="text-[22px] font-bold text-slate-800">예배 섬김표</h1>
      <div className="flex items-center gap-2">
        <Button
          variant="edit"
          onClick={onToday}
          className="flex items-center gap-1"
        >
          <Navigation size={16} />
          오늘
        </Button>
        {filterName ? (
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-md bg-amber-100 px-3 py-1.5 text-base font-medium text-amber-700"
          >
            <span onClick={onOpenFilter} className="flex items-center gap-1">
              <Filter size={16} /> {filterName}
            </span>
            <span
              onClick={onClearFilter}
              className="flex items-center justify-center rounded hover:bg-amber-200"
            >
              <X size={16} />
            </span>
          </button>
        ) : (
          <Button
            variant="edit"
            onClick={onOpenFilter}
            className="flex items-center gap-1"
          >
            <Filter size={16} />
            담당자 필터
          </Button>
        )}
      </div>
    </div>
  )
}
