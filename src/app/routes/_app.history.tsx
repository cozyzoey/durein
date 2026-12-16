import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { listChanges } from '@/entities/duty/api/queries'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { readViewer } from '@/entities/viewer/api/viewer.server'
import { pageHead } from '@/shared/lib/head'
import { createClient } from '@/shared/lib/supabase/server'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { ChangeTimeline } from '@/widgets/change-timeline/ui/change-timeline'

const PAGE = 100

type HistorySearch = { board?: BoardId; q?: string; before?: number }

const loadChanges = createServerFn()
  .validator((search: HistorySearch) => search)
  .handler(async ({ data: { board, q, before } }) => {
    const supabase = createClient()
    const [viewer, changes] = await Promise.all([
      readViewer(supabase),
      listChanges(supabase, { boardId: board, query: q || undefined, before, limit: PAGE }),
    ])
    return { isEditor: viewer.isEditor, changes }
  })

export const Route = createFileRoute('/_app/history')({
  validateSearch: (search: Record<string, unknown>): HistorySearch => ({
    board: isBoardId(search.board) ? search.board : undefined,
    q: typeof search.q === 'string' && search.q ? search.q.slice(0, 40) : undefined,
    before: Number(search.before) > 0 ? Number(search.before) : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => loadChanges({ data: deps }),
  head: () => pageHead('변경 이력'),
  component: HistoryPage,
})

function HistoryPage() {
  const { board, q = '' } = Route.useSearch()
  const { isEditor, changes } = Route.useLoaderData()

  function hrefFor(next: { board?: string; before?: number }) {
    const sp = new URLSearchParams()
    if (next.board) sp.set('board', next.board)
    if (q) sp.set('q', q)
    if (next.before) sp.set('before', String(next.before))
    return `/history${sp.size ? `?${sp}` : ''}`
  }

  return (
    <main className="mx-auto w-full max-w-3xl">
      <PageHeader title="변경 이력" description={isEditor ? '공개 전 수정까지 모두 보여요.' : '공개된 뒤에 바뀐 것만 보여요.'} />
      <div className="flex flex-col gap-4 px-4 pb-10 lg:px-8">
        <div className="flex flex-wrap gap-2">
          {[undefined, 'serving', 'volunteer'].map((b) => (
            <AppLink
              key={b ?? 'all'}
              href={hrefFor({ board: b })}
              className={cn(
                'flex h-11 items-center rounded-full border px-4 text-base',
                board === b ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {b ? BOARD_LABELS[b as BoardId] : '전체'}
            </AppLink>
          ))}
          <form key={q} className="flex flex-1 gap-2" action="/history">
            {board && <input type="hidden" name="board" value={board} />}
            <Input name="q" defaultValue={q} placeholder="이름이나 역할로 찾기" className="h-11 min-w-40 flex-1 text-base" />
            <Button type="submit" variant="outline" className="h-11 text-base">
              찾기
            </Button>
          </form>
        </div>
        <ChangeTimeline changes={changes} canRevert={isEditor} showBoard={!board} />
        {changes.length === PAGE && (
          <Button asChild variant="outline" className="h-11 self-center text-base">
            <AppLink href={hrefFor({ board, before: changes.at(-1)!.id })}>더 보기</AppLink>
          </Button>
        )}
      </div>
    </main>
  )
}
