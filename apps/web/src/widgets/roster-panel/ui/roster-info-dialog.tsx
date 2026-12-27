import { ListOrdered } from 'lucide-react'
import { type ComponentProps, type ReactNode, type Ref, useImperativeHandle, useState } from 'react'

import type { BoardId } from '@/entities/duty/model/types'
import { loadPublicPools } from '@/features/pool-manage/api/actions'
import { loadPublicRuleDoc } from '@/features/rule-run/api/actions'
import { formatDateTime } from '@durein/platform/dates'
import { Button } from '@durein/ui/button'
import { ChoiceTabs } from '@durein/ui/choice-tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@durein/ui/dialog'
import { Skeleton } from '@durein/ui/skeleton'

type Tab = 'pools' | 'rules'
type Info = {
  pools: Awaited<ReturnType<typeof loadPublicPools>> | null
  doc: Awaited<ReturnType<typeof loadPublicRuleDoc>>
}

export function rosterInfoLabel(board: BoardId) {
  return board === 'serving' ? '담당자·규칙' : '배정 규칙'
}

export type RosterInfoHandle = { open: () => void }

export function RosterInfoDialog({
  board,
  trigger,
  ref,
}: {
  board: BoardId
  trigger?: ReactNode
  ref?: Ref<RosterInfoHandle>
}) {
  const serving = board === 'serving'
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>(serving ? 'pools' : 'rules')
  const [info, setInfo] = useState<Info | null>(null)
  const [failed, setFailed] = useState(false)

  function load() {
    setFailed(false)
    Promise.all([serving ? loadPublicPools() : null, loadPublicRuleDoc({ data: { boardId: board } })])
      .then(([pools, doc]) => setInfo({ pools, doc }))
      .catch(() => setFailed(true))
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next && !info) load()
  }

  useImperativeHandle(ref, () => ({ open: () => handleOpenChange(true) }))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="flex h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 max-sm:h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:border-0 sm:max-w-3xl">
        <DialogHeader className="gap-3 border-b px-4 py-4 pr-14 text-left sm:px-6 sm:pr-14">
          <DialogTitle className="text-xl font-bold md:text-2xl">
            {serving ? '섬김 담당자와 배정 규칙' : '배정 규칙'}
          </DialogTitle>
          <DialogDescription className="sr-only">배정에 쓰는 담당자 목록과 규칙이에요.</DialogDescription>
          {serving && (
            <ChoiceTabs
              items={[
                { key: 'pools', label: '섬김 담당자' },
                { key: 'rules', label: '배정 규칙' },
              ]}
              value={tab}
              onChange={setTab}
            />
          )}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 text-base md:p-6">
          {failed ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted-foreground">불러오지 못했어요.</p>
              <Button variant="outline" className="h-11 text-base" onClick={load}>
                다시 불러오기
              </Button>
            </div>
          ) : !info ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : tab === 'pools' ? (
            <PoolList pools={info.pools ?? []} />
          ) : (
            <RuleDoc doc={info.doc} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function RosterInfoButton({ board, ...props }: ComponentProps<'button'> & { board: BoardId }) {
  return (
    <button
      type="button"
      {...props}
      className="press text-muted-foreground flex h-11 w-11 items-center justify-center gap-2 rounded-xl text-base font-semibold md:h-12 md:w-auto md:px-4 md:text-[17px]"
    >
      <ListOrdered className="size-5.5" aria-hidden />
      <span className="max-md:sr-only">{rosterInfoLabel(board)}</span>
    </button>
  )
}

function PoolList({ pools }: { pools: NonNullable<Info['pools']> }) {
  if (pools.length === 0) return <p className="text-muted-foreground">등록된 담당자가 없어요.</p>
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">위에서부터 차례로 배정해요.</p>
      <ul className="grid gap-3 md:grid-cols-2">
        {pools.map((role) => (
          <li key={role.id} className="rounded-lg border p-4">
            <p className="font-bold">
              {role.group && <span className="text-primary mr-1.5">{role.group}</span>}
              {role.name}
            </p>
            <ol className="mt-2 flex flex-wrap gap-x-1 gap-y-1.5">
              {role.names.map((name, i) => (
                <li key={`${name}-${i}`} className="bg-muted rounded-md px-2 py-0.5">
                  <span className="text-muted-foreground mr-1 tabular-nums">{i + 1}</span>
                  {name}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RuleDoc({ doc }: { doc: Info['doc'] }) {
  if (!doc) return <p className="text-muted-foreground">아직 적힌 규칙이 없어요.</p>
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        v{doc.version}, {formatDateTime(doc.createdAt)}
      </p>
      <p className="leading-relaxed break-words whitespace-pre-wrap">{doc.body}</p>
    </div>
  )
}
