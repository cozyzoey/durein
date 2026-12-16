import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { AppLink } from '@/shared/ui/app-link'
import { createPublicClient } from '@/shared/lib/supabase/server'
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
    <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col pb-6">
      <header className="flex items-center justify-between px-5 pt-5 pb-3">
        <h1 className="text-[28px] font-extrabold tracking-tight">{BOARD_LABELS[data.boardId]}</h1>
        {viewer.isEditor && (
          <AppLink href={`/roster/${data.boardId}/edit`} className="press flex h-10 items-center rounded-xl bg-card px-4 text-base font-semibold shadow-[0_1px_3px_rgb(25_31_40/0.08)]">
            편집
          </AppLink>
        )}
      </header>
      <DutyViews key={data.boardId} {...data} canEdit={false} />
    </main>
  )
}
