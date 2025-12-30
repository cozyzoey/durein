import { Filter, MoreVertical } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Popover, PopoverItem } from '@/shared/ui/popover'

interface CalendarHeaderProps {
  onToday: () => void
  onAddSpecial: () => void
  onOpenFilter: () => void
  filterCount: number
}

export function CalendarHeader({
  onToday,
  onAddSpecial,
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
      <div className="flex gap-2">
        <Button
          variant="edit"
          onClick={onOpenFilter}
          className="relative flex items-center gap-1"
        >
          <Filter size={16} />
          필터
          {filterCount > 0 && (
            <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-base text-white">
              {filterCount}
            </span>
          )}
        </Button>
        <Popover
          trigger={(isOpen) => (
            <Button
              variant="edit"
              aria-label="더보기"
              className={isOpen ? 'bg-slate-200' : ''}
            >
              <MoreVertical size={18} />
            </Button>
          )}
        >
          <PopoverItem onClick={onAddSpecial}>특별예배 추가</PopoverItem>
        </Popover>
      </div>
    </div>
  )
}
