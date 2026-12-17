import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { listChanges } from '@/entities/duty/api/queries'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { readViewer } from '@/entities/viewer/api/viewer.server'
import { pageHead } from '@/shared/lib/head'
import { createClient } from '@/shared/lib/supabase/server'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { ChangeTimeline } from '@/widgets/change-timeline/ui/change-timeline'

const PAGE = 100

type HistorySearch = { q?: string; before?: number }

const loadChanges = createServerFn()
  .validator((input: { board: BoardId } & HistorySearch) => input)
  .handler(async ({ data: { board, q, before } }) => {
    const supabase = createClient()
    const [viewer, changes] = await Promise.all([
      readViewer(supabase),
      listChanges(supabase, { boardId: board, query: q || undefined, before, limit: PAGE }),
    ])
    return { board, isEditor: viewer.isEditor, changes }
  })

export const Route = createFileRoute('/_app/roster/$board/history')({
  validateSearch: (search: Record<string, unknown>): HistorySearch => ({
    q: typeof search.q === 'string' && search.q ? search.q.slice(0, 40) : undefined,
    before: Number(search.before) > 0 ? Number(search.before) : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadChanges({ data: { board: params.board, ...deps } })
  },
  head: ({ params }) => pageHead(isBoardId(params.board) ? `${BOARD_LABELS[params.board]} 변경 이력` : '변경 이력'),
  component: HistoryPage,
})

function HistoryPage() {
  const { q = '' } = Route.useSearch()
  const { board, isEditor, changes } = Route.useLoaderData()
  const path = `/roster/${board}/history`

  function moreHref(before: number) {
    const sp = new URLSearchParams()
    if (q) sp.set('q', q)
    sp.set('before', String(before))
    return `${path}?${sp}`
  }

  return (
    <main className="mx-auto w-full max-w-3xl">
      <PageHeader
        title={`${BOARD_LABELS[board]} 변경 이력`}
        description={isEditor ? '공개 전 수정까지 모두 보여요.' : '공개된 뒤에 바뀐 것만 보여요.'}
        actions={
          <Button asChild variant="ghost" className="h-11 text-base">
            <AppLink href={isEditor ? `/roster/${board}/edit` : `/roster/${board}`}>{BOARD_LABELS[board]}로</AppLink>
          </Button>
        }
      />
      <div className="flex flex-col gap-4 px-4 pb-10 lg:px-8">
        <form key={q} className="flex gap-2" action={path}>
          <Input name="q" defaultValue={q} placeholder="이름이나 역할로 찾기" className="h-11 min-w-40 flex-1 text-base" />
          <Button type="submit" variant="outline" className="h-11 text-base">
            찾기
          </Button>
        </form>
        <ChangeTimeline changes={changes} canRevert={isEditor} />
        {changes.length === PAGE && (
          <Button asChild variant="outline" className="h-11 self-center text-base">
            <AppLink href={moreHref(changes.at(-1)!.id)}>더 보기</AppLink>
          </Button>
        )}
      </div>
    </main>
  )
}
