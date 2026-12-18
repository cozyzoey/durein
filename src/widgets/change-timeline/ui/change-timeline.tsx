import { Inbox, Undo2 } from 'lucide-react'
import { useRouter } from '@tanstack/react-router'
import { useTransition } from 'react'

import { type AssignmentChange, SOURCE_LABELS } from '@/entities/duty/model/types'
import { shortDateWithDay } from '@/shared/lib/dates'
import { notify } from '@/shared/lib/notify'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'

const dayFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})
const timeFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit' })

type Entry = { key: string; changes: AssignmentChange[] }

function groupEntries(changes: AssignmentChange[]) {
  const days = new Map<string, Entry[]>()
  const bySet = new Map<string, Entry>()
  for (const change of changes) {
    const day = dayFormat.format(new Date(change.changed_at))
    const list = days.get(day) ?? []
    days.set(day, list)
    const groupable = change.change_set_id && change.source !== 'manual'
    const existing = groupable ? bySet.get(change.change_set_id!) : undefined
    if (existing) {
      existing.changes.push(change)
      continue
    }
    const entry = { key: String(change.id), changes: [change] }
    if (groupable) bySet.set(change.change_set_id!, entry)
    list.push(entry)
  }
  return [...days.entries()]
}

function dotColor(change: AssignmentChange) {
  if (change.source === 'swap') return 'bg-violet-500'
  if (change.source === 'revert') return 'bg-slate-400'
  if (change.source === 'import' || change.source === 'rule') return 'bg-sky-500'
  if (change.op === 'insert') return 'bg-emerald-500'
  if (change.op === 'delete') return 'bg-rose-500'
  return 'bg-amber-500'
}

function ValueChange({ change }: { change: AssignmentChange }) {
  return (
    <span className="text-base">
      <span className="text-muted-foreground">{change.role_name}</span>{' '}
      <span className="text-muted-foreground">{shortDateWithDay(change.date)}</span>{' '}
      <span className={cn(change.old_value ? 'line-through decoration-1' : 'text-muted-foreground')}>
        {change.old_value || '빈칸'}
      </span>
      <span className="text-muted-foreground mx-1">→</span>
      <strong className={cn(!change.new_value && 'text-muted-foreground font-normal')}>
        {change.new_value || '빈칸'}
      </strong>
    </span>
  )
}

export function ChangeTimeline({
  changes,
  canRevert,
  onChanged,
}: {
  changes: AssignmentChange[]
  canRevert: boolean
  onChanged?: () => void
}) {
  const router = useRouter()
  const [pending, start] = useTransition()

  function handleRevert(change: AssignmentChange) {
    start(async () => {
      try {
        const { revertChange } = await import('@/features/duty-edit/api/mutations')
        await revertChange(change.id)
        void notify('success', '되돌렸어요. 되돌린 것도 이력에 남아요.')
        router.invalidate()
        onChanged?.()
      } catch {
        void notify('error', '되돌리지 못했어요.')
      }
    })
  }

  if (changes.length === 0) {
    return (
      <div className="text-muted-foreground m-auto flex flex-col items-center gap-3 py-10">
        <Inbox className="size-10" aria-hidden />
        <p className="text-base">아직 바뀐 내용이 없어요.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {groupEntries(changes).map(([day, entries]) => (
        <section key={day}>
          <h3 className="text-muted-foreground mb-2 text-base font-semibold">{day}</h3>
          <ol className="relative ml-2 border-l pl-6">
            {entries.map((entry) => {
              const first = entry.changes[0]
              const isSwap = first.source === 'swap' && entry.changes.length === 2
              return (
                <li key={entry.key} className="relative pb-5 last:pb-1">
                  <span
                    className={cn(
                      'ring-background absolute top-2 -left-[31px] size-3 rounded-full ring-4',
                      dotColor(first),
                    )}
                  />
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {isSwap ? (
                      <span className="text-base font-semibold">
                        {first.role_name} {shortDateWithDay(entry.changes[1].date)} ↔ {shortDateWithDay(first.date)}{' '}
                        맞바꿈
                      </span>
                    ) : null}
                    {entry.changes.length > 1 && !isSwap && (
                      <span className="text-base font-semibold">
                        {SOURCE_LABELS[first.source] ?? first.source} {entry.changes.length}칸
                      </span>
                    )}
                    {!first.was_published && canRevert && <Badge variant="outline">공개 전</Badge>}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {entry.changes.slice(0, 8).map((change) => (
                      <div key={change.id} className="flex flex-wrap items-center gap-2">
                        <ValueChange change={change} />
                        {canRevert && change.role_id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground h-11 text-base"
                            disabled={pending}
                            onClick={() => handleRevert(change)}
                          >
                            <Undo2 /> 되돌리기
                          </Button>
                        )}
                      </div>
                    ))}
                    {entry.changes.length > 8 && (
                      <span className="text-muted-foreground text-base">외 {entry.changes.length - 8}칸</span>
                    )}
                  </div>
                  <div className="text-muted-foreground mt-0.5 text-sm">
                    {timeFormat.format(new Date(first.changed_at))} · {first.changed_by_name ?? '이름 없음'} ·{' '}
                    {SOURCE_LABELS[first.source] ?? first.source}
                    {first.reason ? ` · ${first.reason}` : ''}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
