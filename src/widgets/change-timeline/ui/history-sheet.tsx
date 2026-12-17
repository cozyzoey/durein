import { type FormEvent, type ReactNode, useRef, useState } from 'react'

import { listChanges } from '@/entities/duty/api/queries'
import { type AssignmentChange, BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { notify } from '@/shared/lib/notify'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

import { ChangeTimeline } from './change-timeline'

const PAGE = 50

export function HistorySheet({ board, trigger }: { board: BoardId; trigger: ReactNode }) {
  const { viewer } = useViewer()
  const [query, setQuery] = useState('')
  const [changes, setChanges] = useState<AssignmentChange[] | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const requestId = useRef(0)

  async function load(q: string, before?: number) {
    const id = ++requestId.current
    setLoading(true)
    try {
      const { createClient } = await import('@/shared/lib/supabase/client')
      const rows = await listChanges(createClient(), { boardId: board, query: q || undefined, before, limit: PAGE })
      if (id !== requestId.current) return
      setChanges((prev) => (before && prev ? [...prev, ...rows] : rows))
      setHasMore(rows.length === PAGE)
    } catch {
      if (id !== requestId.current) return
      setChanges((prev) => prev ?? [])
      void notify('error', '변경 이력을 불러오지 못했어요.')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }

  function handleOpenChange(open: boolean) {
    if (open) void load(query)
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChanges(null)
    void load(query)
  }

  return (
    <Sheet onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle className="text-lg">{BOARD_LABELS[board]} 변경 이력</SheetTitle>
          <SheetDescription className="text-base">
            {viewer.isEditor ? '공개 전 수정까지 모두 보여요.' : '공개된 뒤에 바뀐 것만 보여요.'}
          </SheetDescription>
          <form className="mt-2 flex gap-2" onSubmit={handleSearch}>
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value.slice(0, 40))}
              placeholder="이름이나 역할로 찾기"
              className="h-11 flex-1 text-base"
            />
            <Button type="submit" variant="outline" className="h-11 text-base">
              찾기
            </Button>
          </form>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          {changes ? (
            <ChangeTimeline changes={changes} canRevert={viewer.isEditor} onChanged={() => load(query)} />
          ) : (
            <p className="py-10 text-center text-base text-muted-foreground">불러오는 중이에요.</p>
          )}
          {changes && hasMore && (
            <Button
              variant="outline"
              className="h-11 self-center text-base"
              disabled={loading}
              onClick={() => load(query, changes.at(-1)!.id)}
            >
              더 보기
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
