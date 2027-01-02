import { History } from 'lucide-react'
import { type ComponentProps, type ReactNode, type Ref, useImperativeHandle, useRef, useState } from 'react'

import { listChanges } from '@/entities/duty/api/queries'
import { type AssignmentChange, BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { canEdit } from '@durein/platform/viewer'
import { useViewer } from '@durein/platform/use-viewer'
import { useReturnFocus } from '@durein/ui/lib/use-return-focus'
import { cn } from '@durein/ui/lib/utils'
import { notify } from '@durein/platform/notify'
import { Button } from '@durein/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@durein/ui/sheet'

import { ChangeTimeline } from './change-timeline'

const PAGE = 50

export type HistorySheetHandle = { open: () => void }

export function HistorySheet({
  board,
  trigger,
  ref,
}: {
  board: BoardId
  trigger?: ReactNode
  ref?: Ref<HistorySheetHandle>
}) {
  const { viewer } = useViewer()
  const returnFocus = useReturnFocus()
  const [open, setOpen] = useState(false)
  const [changes, setChanges] = useState<AssignmentChange[] | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const requestId = useRef(0)

  async function load(before?: number) {
    const id = ++requestId.current
    setLoading(true)
    try {
      const { createClient } = await import('@durein/platform/supabase/client')
      const rows = await listChanges(createClient(), { boardId: board, before, limit: PAGE })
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

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) void load()
  }

  useImperativeHandle(ref, () => ({ open: () => handleOpenChange(true) }))

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
      <SheetContent {...(!trigger && returnFocus)} className="w-full gap-0 sm:max-w-lg" aria-describedby={undefined}>
        <SheetHeader className="border-b">
          <SheetTitle className="text-lg md:text-[22px] md:font-extrabold">{BOARD_LABELS[board]} 변경 이력</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          {changes ? (
            <ChangeTimeline changes={changes} canRevert={canEdit(viewer, board)} onChanged={() => load()} />
          ) : (
            <p className="text-muted-foreground m-auto text-base">불러오는 중이에요.</p>
          )}
          {changes && hasMore && (
            <Button
              variant="outline"
              className="h-11 self-center text-base"
              pending={loading}
              onClick={() => load(changes.at(-1)!.id)}
            >
              더 보기
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function HistoryButton({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'press text-muted-foreground flex h-11 w-11 items-center justify-center gap-2 rounded-xl text-base font-semibold md:h-12 md:w-auto md:px-4 md:text-[17px]',
        className,
      )}
    >
      <History className="size-5.5" aria-hidden />
      <span className="max-md:sr-only">변경 이력</span>
    </button>
  )
}
