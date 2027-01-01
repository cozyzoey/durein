import {
  ArrowUpDown,
  CalendarPlus,
  Download,
  Ellipsis,
  Eye,
  History,
  ListOrdered,
  ListPlus,
  Search,
  Send,
  Users,
} from 'lucide-react'
import { useRef } from 'react'

import type { HiddenDate } from '@/entities/duty/model/grid'
import type { BoardId } from '@/entities/duty/model/types'
import { HistorySheet, type HistorySheetHandle } from '@/widgets/change-timeline/ui/history-sheet'
import { shortDateWithDay } from '@durein/platform/dates'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@durein/ui/dropdown-menu'

export function EditMenu({
  board,
  publishLabel,
  cannotPublish,
  hiddenDates,
  onOpen,
  onPublish,
  onSearch,
  onOpenPanel,
  onAddRole,
  onOrderRoles,
  onAddDate,
  onShowDate,
  onDownload,
}: {
  board: BoardId
  publishLabel: string
  cannotPublish: boolean
  hiddenDates: HiddenDate[]
  onOpen: () => void
  onPublish: () => void
  onSearch: () => void
  onOpenPanel?: (panel: 'pools' | 'rules') => void
  onAddRole: () => void
  onOrderRoles: () => void
  onAddDate: () => void
  onShowDate: (date: string) => void
  onDownload: () => void
}) {
  const history = useRef<HistorySheetHandle>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const chosen = useRef<(() => void) | null>(null)

  function choose(action: () => void) {
    chosen.current = action
  }

  function runChosen(event: Event) {
    const action = chosen.current
    if (!action) return
    chosen.current = null
    event.preventDefault()
    trigger.current?.focus({ preventScroll: true })
    action()
  }

  return (
    <>
      <DropdownMenu onOpenChange={(open) => open && onOpen()}>
        <DropdownMenuTrigger
          ref={trigger}
          aria-label="더보기"
          className="press text-muted-foreground flex size-11 items-center justify-center rounded-xl md:hidden"
        >
          <Ellipsis className="size-5.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          collisionPadding={8}
          onCloseAutoFocus={runChosen}
          className="max-w-[min(20rem,calc(100vw-1rem))] min-w-[min(14rem,calc(100vw-1rem))] rounded-xl md:hidden [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:gap-3 [&_[role=menuitem]]:px-3 [&_[role=menuitem]]:text-base [&_[role=menuitem]_svg]:size-5"
        >
          <DropdownMenuItem disabled={cannotPublish} onSelect={() => choose(onPublish)}>
            <Send aria-hidden />
            {publishLabel}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => choose(onSearch)}>
            <Search aria-hidden />
            이름 찾기
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => choose(() => history.current?.open())}>
            <History aria-hidden />
            변경 이력
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {board === 'serving' && (
            <DropdownMenuItem onSelect={() => choose(() => onOpenPanel?.('pools'))}>
              <Users aria-hidden />
              섬김 담당자
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => choose(() => onOpenPanel?.('rules'))}>
            <ListOrdered aria-hidden />
            배정 규칙
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => choose(onAddRole)}>
            <ListPlus aria-hidden />
            역할 추가
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => choose(onOrderRoles)}>
            <ArrowUpDown aria-hidden />
            역할 순서
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => choose(onAddDate)}>
            <CalendarPlus aria-hidden />
            특별 날짜 열
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => choose(onDownload)}>
            <Download aria-hidden />
            엑셀(CSV)
          </DropdownMenuItem>
          {hiddenDates.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-muted-foreground px-3 text-base">
                숨긴 날짜 ({hiddenDates.length})
              </DropdownMenuLabel>
              {hiddenDates.map(({ date, label }) => (
                <DropdownMenuItem key={date} onSelect={() => choose(() => onShowDate(date))}>
                  <Eye aria-hidden />
                  {shortDateWithDay(date)} {label} 다시 보이기
                </DropdownMenuItem>
              ))}
            </>
          )}
          <DropdownMenuSeparator />
          <p className="text-muted-foreground px-3 py-2 text-base break-keep">
            날짜를 누르면 공개해요.
            <span className="flex items-center gap-1.5">
              <span className="bg-iris size-2 shrink-0 rounded-full" aria-hidden /> 공개 후 바뀐 칸
            </span>
          </p>
        </DropdownMenuContent>
      </DropdownMenu>
      <HistorySheet board={board} ref={history} />
    </>
  )
}
