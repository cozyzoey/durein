import { createFileRoute, notFound, useLocation } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useRef } from 'react'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardBoard } from '@durein/platform/viewer.server'
import { useViewer } from '@durein/platform/use-viewer'
import { PRIVATE_CACHE, PUBLIC_CACHE } from '@durein/platform/cache'
import { isReleasedBoard } from '@durein/platform/release'
import { seoulToday } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { cn } from '@durein/ui/lib/utils'
import { ModeToggle } from '@durein/ui/mode-toggle'
import { HistoryButton, HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
import { readLeftDate } from '@/widgets/duty-grid/lib/visible-date'
import { DutyViews } from '@/widgets/duty-views/ui/duty-views'
import { MoreMenu } from '@/widgets/duty-views/ui/more-menu'
import { RosterInfoButton, RosterInfoDialog } from '@/widgets/roster-panel/ui/roster-info-dialog'

const loadPublicBoard = createServerFn()
  .validator((input: { board: BoardId }) => input)
  .handler(async ({ data: { board } }) => loadBoard(await guardBoard(board), board, seoulToday(), 'read'))

export const Route = createFileRoute('/_app/roster/$board/')({
  loader: ({ params }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadPublicBoard({ data: { board: params.board } })
  },
  headers: ({ params }) => ({ 'Cache-Control': isReleasedBoard(params.board) ? PUBLIC_CACHE : PRIVATE_CACHE }),
  head: ({ params }) => pageHead(isBoardId(params.board) ? BOARD_LABELS[params.board] : '표'),
  component: RosterPage,
})

function RosterPage() {
  const data = Route.useLoaderData()
  const { viewer } = useViewer()
  const scroller = useRef<HTMLDivElement>(null)
  const startDate = useLocation({ select: ({ state }) => state.rosterDate })

  function getState() {
    return { rosterDate: scroller.current ? readLeftDate(scroller.current) : undefined }
  }

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col pb-6 md:h-dvh md:flex-none md:pb-0">
      <DutyViews
        key={data.boardId}
        {...data}
        canEdit={false}
        scroller={scroller}
        startDate={startDate}
        title={BOARD_LABELS[data.boardId]}
        actions={
          <>
            <div className={cn('contents', viewer.isEditor && 'max-lg:hidden')}>
              <RosterInfoDialog board={data.boardId} trigger={<RosterInfoButton board={data.boardId} />} />
              <HistorySheet board={data.boardId} trigger={<HistoryButton />} />
            </div>
            {viewer.isEditor && (
              <>
                <ModeToggle editing={false} href={`/roster/${data.boardId}/edit`} getState={getState} />
                <MoreMenu board={data.boardId} />
              </>
            )}
          </>
        }
      />
    </main>
  )
}
