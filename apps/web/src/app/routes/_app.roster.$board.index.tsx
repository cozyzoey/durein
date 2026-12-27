import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardBoard } from '@/entities/viewer/api/viewer.server'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PRIVATE_CACHE, PUBLIC_CACHE } from '@/shared/config/cache'
import { isReleasedBoard } from '@/shared/config/release'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { cn } from '@durein/ui/lib/utils'
import { ModeToggle } from '@durein/ui/mode-toggle'
import { HistoryButton, HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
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
  return (
    <main className="flex min-h-0 w-full flex-1 flex-col pb-6 md:h-dvh md:pb-0">
      <DutyViews
        key={data.boardId}
        {...data}
        canEdit={false}
        title={BOARD_LABELS[data.boardId]}
        actions={
          <>
            <div className={cn('contents', viewer.isEditor && 'max-lg:hidden')}>
              <RosterInfoDialog board={data.boardId} trigger={<RosterInfoButton board={data.boardId} />} />
              <HistorySheet board={data.boardId} trigger={<HistoryButton />} />
              {viewer.isEditor && <ModeToggle editing={false} href={`/roster/${data.boardId}/edit`} />}
            </div>
            {viewer.isEditor && <MoreMenu board={data.boardId} />}
          </>
        }
      />
    </main>
  )
}
