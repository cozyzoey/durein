import { useRouter } from '@tanstack/react-router'
import { Ellipsis, History, ListOrdered, Pencil } from 'lucide-react'
import { useRef } from 'react'

import type { BoardId } from '@/entities/duty/model/types'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { HistorySheet, type HistorySheetHandle } from '@/widgets/change-timeline/ui/history-sheet'
import { RosterInfoDialog, type RosterInfoHandle, rosterInfoLabel } from '@/widgets/roster-panel/ui/roster-info-dialog'

export function MoreMenu({ board }: { board: BoardId }) {
  const router = useRouter()
  const info = useRef<RosterInfoHandle>(null)
  const history = useRef<HistorySheetHandle>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="더보기"
          className="press text-muted-foreground flex size-11 items-center justify-center rounded-xl lg:hidden"
        >
          <Ellipsis className="size-5.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-44 rounded-xl lg:hidden [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:gap-3 [&_[role=menuitem]]:px-3 [&_[role=menuitem]]:text-base"
        >
          <DropdownMenuItem onSelect={() => void router.navigate({ href: `/roster/${board}/edit` })}>
            <Pencil className="size-5" aria-hidden />
            편집
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => info.current?.open()}>
            <ListOrdered className="size-5" aria-hidden />
            {rosterInfoLabel(board)}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => history.current?.open()}>
            <History className="size-5" aria-hidden />
            변경 이력
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RosterInfoDialog board={board} ref={info} />
      <HistorySheet board={board} ref={history} />
    </>
  )
}
