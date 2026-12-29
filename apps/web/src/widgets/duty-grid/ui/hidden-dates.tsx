import { EyeOff } from 'lucide-react'

import type { HiddenDate } from '@/entities/duty/model/grid'
import { shortDateWithDay } from '@durein/platform/dates'
import { Button } from '@durein/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@durein/ui/dropdown-menu'

export function HiddenDates({ dates, onShow }: { dates: HiddenDate[]; onShow: (date: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-11 text-base">
          <EyeOff /> 숨긴 날짜 ({dates.length})
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {dates.map(({ date, label }) => (
          <DropdownMenuItem key={date} className="min-h-11 text-base" onSelect={() => onShow(date)}>
            {shortDateWithDay(date)} {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
