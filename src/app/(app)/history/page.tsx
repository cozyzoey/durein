import type { Metadata } from 'next'
import Link from 'next/link'

import { listChanges } from '@/entities/duty/api/queries'
import { BOARD_LABELS, isBoardId } from '@/entities/duty/model/types'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { createClient } from '@/shared/lib/supabase/server'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { ChangeTimeline } from '@/widgets/change-timeline/ui/change-timeline'

export const metadata: Metadata = { title: '변경 이력' }

const PAGE = 100

export default async function HistoryPage({ searchParams }: PageProps<'/history'>) {
  const params = await searchParams
  const board = isBoardId(params.board) ? params.board : undefined
  const q = typeof params.q === 'string' ? params.q.slice(0, 40) : ''
  const before = Number(params.before) > 0 ? Number(params.before) : undefined
  const viewer = await getViewer()
  const supabase = await createClient()
  const changes = await listChanges(supabase, { boardId: board, query: q || undefined, before, limit: PAGE })
  const hrefFor = (next: { board?: string; before?: number }) => {
    const sp = new URLSearchParams()
    if (next.board) sp.set('board', next.board)
    if (q) sp.set('q', q)
    if (next.before) sp.set('before', String(next.before))
    return `/history${sp.size ? `?${sp}` : ''}`
  }
  return (
    <main className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="변경 이력"
        description={viewer.isEditor ? '공개 전 수정까지 모두 보여요.' : '공개된 뒤에 바뀐 것만 보여요.'}
      />
      <div className="flex flex-col gap-4 px-4 pb-10 lg:px-8">
        <div className="flex flex-wrap gap-2">
          {[undefined, 'serving', 'volunteer'].map((b) => (
            <Link
              key={b ?? 'all'}
              href={hrefFor({ board: b })}
              className={cn(
                'flex h-11 items-center rounded-full border px-4 text-base',
                board === b ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {b ? BOARD_LABELS[b as 'serving' | 'volunteer'] : '전체'}
            </Link>
          ))}
          <form className="flex flex-1 gap-2" action="/history">
            {board && <input type="hidden" name="board" value={board} />}
            <Input name="q" defaultValue={q} placeholder="이름이나 역할로 찾기" className="h-11 min-w-40 flex-1 text-base" />
            <Button type="submit" variant="outline" className="h-11 text-base">
              찾기
            </Button>
          </form>
        </div>
        <ChangeTimeline changes={changes} canRevert={viewer.isEditor} showBoard={!board} />
        {changes.length === PAGE && (
          <Button asChild variant="outline" className="h-11 self-center text-base">
            <Link href={hrefFor({ board, before: changes.at(-1)!.id })}>더 보기</Link>
          </Button>
        )}
      </div>
    </main>
  )
}
