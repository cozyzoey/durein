import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { History } from 'lucide-react'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { ModeToggle } from '@/shared/ui/mode-toggle'
import { createPublicClient } from '@/shared/lib/supabase/server'
import { HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
import { DutyViews } from '@/widgets/duty-views/ui/duty-views'

const loadPublicBoard = createServerFn()
  .validator((input: { board: BoardId }) => input)
  .handler(({ data: { board } }) => loadBoard(createPublicClient(), board, 'rolling', seoulToday(), false))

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
    <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col pb-6 md:max-w-none lg:max-w-320">
      <DutyViews
        key={data.boardId}
        {...data}
        canEdit={false}
        title={BOARD_LABELS[data.boardId]}
        actions={
          <>
            <HistorySheet
              board={data.boardId}
              trigger={
                <button
                  type="button"
                  className="press text-muted-foreground flex h-11 w-11 items-center justify-center gap-2 rounded-xl text-base font-semibold md:h-12 md:w-auto md:px-4 md:text-[17px]"
                >
                  <History className="size-5.5" aria-hidden />
                  <span className="max-md:sr-only">변경 이력</span>
                </button>
              }
            />
            {viewer.isEditor && <ModeToggle editing={false} href={`/roster/${data.boardId}/edit`} />}
          </>
        }
      />
    </main>
  )
}
