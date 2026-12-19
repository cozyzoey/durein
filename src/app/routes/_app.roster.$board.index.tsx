import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { ModeToggle } from '@/shared/ui/mode-toggle'
import { createPublicClient } from '@/shared/lib/supabase/server'
import { HistoryButton, HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
import { DutyViews } from '@/widgets/duty-views/ui/duty-views'
import { RosterInfoDialog } from '@/widgets/roster-panel/ui/roster-info-dialog'

const loadPublicBoard = createServerFn()
  .validator((input: { board: BoardId }) => input)
  .handler(({ data: { board } }) => loadBoard(createPublicClient(), board, seoulToday(), 'read'))

export const Route = createFileRoute('/_app/roster/$board/')({
  loader: ({ params }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadPublicBoard({ data: { board: params.board } })
  },
  headers: () => ({ 'Cache-Control': PUBLIC_CACHE }),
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
            <RosterInfoDialog board={data.boardId} />
            <HistorySheet board={data.boardId} trigger={<HistoryButton />} />
            {viewer.isEditor && <ModeToggle editing={false} href={`/roster/${data.boardId}/edit`} />}
          </>
        }
      />
    </main>
  )
}
