import { createFileRoute, notFound, useLocation } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useRef } from 'react'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { useViewer } from '@durein/platform/use-viewer'
import { PUBLIC_CACHE } from '@durein/platform/cache'
import { createPublicClient } from '@durein/platform/supabase/server'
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
  .handler(async ({ data: { board } }) => loadBoard(createPublicClient(), board, seoulToday(), 'read'))

export const Route = createFileRoute('/_app/roster/$board/')({
  validateSearch: (search: Record<string, unknown>): { mine?: true } => (search.mine === true ? { mine: true } : {}),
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
  const { mine = false } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { viewer } = useViewer()
  const scroller = useRef<HTMLDivElement>(null)
  const startDate = useLocation({ select: ({ state }) => state.rosterDate })

  function getState() {
    return { rosterDate: scroller.current ? readLeftDate(scroller.current) : undefined }
  }

  function setMineOnly(mineOnly: boolean) {
    void navigate({ search: { mine: mineOnly || undefined }, state: true, replace: true, resetScroll: false })
  }

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col pb-6 md:h-dvh md:flex-none md:pb-0">
      <DutyViews
        key={data.boardId}
        {...data}
        canEdit={false}
        mineOnly={mine}
        onMineOnlyChange={setMineOnly}
        scroller={scroller}
        startDate={startDate}
        title={BOARD_LABELS[data.boardId]}
        actions={
          <>
            <div className={cn('contents', viewer.isEditor && 'max-lg:hidden')}>
              <RosterInfoDialog board={data.boardId} trigger={<RosterInfoButton />} />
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
