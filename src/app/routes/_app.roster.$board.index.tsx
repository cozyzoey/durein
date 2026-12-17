import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { History } from 'lucide-react'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { AppLink } from '@/shared/ui/app-link'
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
      <header className="flex items-center justify-between gap-4 px-4 pt-5 pb-3 md:px-8 md:pt-8 md:pb-5 lg:px-12">
        <h1 className="text-[28px] font-extrabold tracking-tight md:text-[34px] lg:text-[40px]">{BOARD_LABELS[data.boardId]}</h1>
        <div className="flex items-center gap-2">
          <HistorySheet
            board={data.boardId}
            trigger={
              <button
                type="button"
                className="press flex h-11 items-center gap-2 rounded-xl px-3 text-base font-semibold text-muted-foreground md:h-12 md:px-4 md:text-[17px]"
              >
                <History className="hidden size-5.5 md:block" aria-hidden />
                변경 이력
              </button>
            }
          />
          {viewer.isEditor && (
            <AppLink
              href={`/roster/${data.boardId}/edit`}
              className="press flex h-11 items-center rounded-xl bg-muted px-4 text-base font-semibold md:h-12 md:rounded-[14px] md:bg-highlight md:px-4.5 md:text-[17px] md:font-bold md:text-primary"
            >
              편집
            </AppLink>
          )}
        </div>
      </header>
      <DutyViews key={data.boardId} {...data} canEdit={false} />
    </main>
  )
}
