import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { type BoardSearch, loadBoard, parseBoardSearch } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { createPublicClient } from '@/shared/lib/supabase/server'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { DutyGrid } from '@/widgets/duty-grid/ui/duty-grid'

const loadPublicBoard = createServerFn()
  .validator((input: { board: BoardId } & BoardSearch) => input)
  .handler(({ data: { board, ...search } }) => loadBoard(createPublicClient(), board, search, seoulToday(), false))

export const Route = createFileRoute('/_app/roster/$board/')({
  validateSearch: parseBoardSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadPublicBoard({ data: { board: params.board, ...deps } })
  },
  headers: () => ({ 'Cache-Control': PUBLIC_CACHE }),
  head: ({ params }) => pageHead(isBoardId(params.board) ? BOARD_LABELS[params.board] : '표'),
  component: RosterPage,
})

function RosterPage() {
  const data = Route.useLoaderData()
  const { viewer } = useViewer()
  const search = Route.useSearch()
  const query = new URLSearchParams(Object.entries(search).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]))
  return (
    <main className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeader
        title={BOARD_LABELS[data.boardId]}
        description="역할이 행, 날짜가 열이에요. 이름을 찾으면 그 칸만 강조돼요."
        actions={
          viewer.isEditor && (
            <Button asChild className="h-11 text-base">
              <AppLink href={`/roster/${data.boardId}/edit${query.size ? `?${query}` : ''}`}>편집</AppLink>
            </Button>
          )
        }
      />
      <DutyGrid key={data.boardId} {...data} canEdit={false} />
    </main>
  )
}
