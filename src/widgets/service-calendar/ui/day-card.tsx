import { Pencil } from 'lucide-react'

import { cn } from '@/shared/lib'
import { Badge } from '@/shared/ui/badge'

interface DayCardProps extends React.HTMLAttributes<HTMLDivElement> {
  date: Date
  isToday: boolean
  hasRegularService?: boolean
  onEdit: () => void
  children: React.ReactNode
}

export function DayCard({
  date,
  isToday,
  hasRegularService,
  onEdit,
  children,
  ...props
}: DayCardProps) {
  const dow = date.getDay()
  const isSunday = dow === 0
  const isFriday = dow === 5

  const headerBg = isSunday
    ? 'bg-purple-50'
    : isFriday && hasRegularService
      ? 'bg-sky-50'
      : hasRegularService
        ? 'bg-purple-50'
        : 'bg-emerald-50'

  const textColor = 'text-slate-800'

  const dayLabel = isSunday
    ? '주일'
    : ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][
        dow
      ]

  return (
    <div
      {...props}
      className="flex max-h-[530px] w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white shadow-md"
    >
      <div
        className={cn(
          'flex shrink-0 items-center justify-between px-4 py-3.5',
          headerBg
        )}
      >
        <div className="flex items-baseline gap-2">
          <span className={cn('text-[28px] font-bold', textColor)}>
            {date.getDate()}
          </span>
          <span className="text-base font-medium text-slate-500">
            {dayLabel}
          </span>
          {isToday && <Badge variant="primary">오늘</Badge>}
        </div>
        <button
          onClick={onEdit}
          aria-label="수정"
          className="rounded-md p-1.5 text-slate-400 transition-colors outline-none hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
        >
          <Pencil size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
