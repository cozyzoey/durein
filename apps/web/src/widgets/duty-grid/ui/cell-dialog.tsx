import { ArrowLeftRight } from 'lucide-react'
import { type FocusEvent, useRef, useState } from 'react'

import type { CellItem } from '@/features/duty-edit/api/mutations'
import type { Candidate, DutyRole } from '@/entities/duty/model/types'
import type { GridColumn } from '@/entities/duty/model/grid'
import { shortDateWithDay } from '@durein/platform/dates'
import { DOUBLE_TAP_MS, notify, skipSecondTap, type Tap } from '@durein/platform/notify'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { useReturnFocus } from '@durein/ui/lib/use-return-focus'
import { Label } from '@durein/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@durein/ui/sheet'

import { type CandidateChoice, idsOf } from '../lib/candidates'
import { nearestWeeks, type SwapWeek } from '../lib/swap-weeks'

export type CellTarget = { role: DutyRole; column: GridColumn; value: string; actual: string; openedBy?: Tap }

const TYPES_FIRST = '(pointer: fine) and (width >= 48rem)'
const CHIP = 'press min-h-11 rounded-xl border text-base [overflow-wrap:anywhere] hover:bg-accent disabled:opacity-50'

function selectAll({ currentTarget }: FocusEvent<HTMLInputElement>) {
  requestAnimationFrame(() => currentTarget.select())
}

function roleTitle({ name, group_name }: DutyRole) {
  return !group_name || name.startsWith(group_name) ? name : `${group_name} ${name}`
}

export function CellDialog({
  target,
  onClose,
  candidates,
  weeks,
  onSave,
  onSwap,
}: {
  target: CellTarget
  onClose: () => void
  candidates: CandidateChoice[]
  weeks: SwapWeek[]
  onSave: (item: CellItem) => Promise<void>
  onSwap: (date: string) => Promise<void>
}) {
  const { role, column, openedBy } = target
  const [value, setValue] = useState(target.value)
  const [showAllWeeks, setShowAllWeeks] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const returnFocus = useReturnFocus()
  const input = useRef<HTMLInputElement>(null)
  const typed = value.trim()
  const unchanged = value === target.value || typed === target.value
  const others = weeks.filter((week) => week.date !== column.date && week.value !== target.value)
  const near = nearestWeeks(others, column.date)

  async function run(key: string, action: () => Promise<void>) {
    if (busy) return
    setBusy(key)
    try {
      await action()
      onClose()
    } catch {
      void notify('error', '저장하지 못했어요. 다시 눌러 주세요.')
      setBusy(null)
    }
  }

  function save(key: string, next: string, picked?: Candidate) {
    return run(key, () => onSave({ role_id: role.id, date: column.date, value: next, ...(picked && idsOf(picked)) }))
  }

  function handleOpenFocus(event: Event) {
    returnFocus.onOpenAutoFocus()
    event.preventDefault()
    if (input.current && window.matchMedia(TYPES_FIRST).matches) input.current.focus({ preventScroll: true })
    else (event.currentTarget as HTMLElement).focus({ preventScroll: true })
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="gap-0 rounded-t-[28px] border-0 pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none max-md:max-h-[min(var(--visible-height,100dvh),calc(100dvh-1rem))]"
        onOpenAutoFocus={handleOpenFocus}
        onCloseAutoFocus={returnFocus.onCloseAutoFocus}
        onPointerDownOutside={(event) => {
          const { timeStamp } = event.detail.originalEvent
          if (openedBy && timeStamp - openedBy.at < DOUBLE_TAP_MS) event.preventDefault()
        }}
      >
        <SheetHeader className="gap-1 pb-3">
          <SheetTitle className="text-xl font-bold break-keep">
            {roleTitle(role)} · {shortDateWithDay(target.actual)}
          </SheetTitle>
          <SheetDescription className="text-base break-keep">
            지금 <strong className="text-foreground">{target.value || '빈칸'}</strong>
            {column.label ? ` · ${column.label}` : ''}
            {column.status === 'published' ? ' · 공개됨' : ' · 공개 전'}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4">
          {candidates.length > 0 && (
            <section aria-label="담당자 후보" className="flex flex-col gap-2">
              <h3 className="text-muted-foreground text-base">누르면 바로 바뀌어요</h3>
              <div className="flex flex-wrap gap-2">
                {candidates.map((candidate) => (
                  <button
                    key={candidate.key}
                    type="button"
                    disabled={!!busy}
                    aria-busy={busy === `pick ${candidate.key}` || undefined}
                    className={`${CHIP} aria-busy:bg-accent px-4 font-semibold`}
                    onClick={skipSecondTap(
                      openedBy,
                      () => void save(`pick ${candidate.key}`, candidate.name, candidate),
                    )}
                  >
                    {candidate.label}
                  </button>
                ))}
              </div>
            </section>
          )}
          {others.length > 0 && (
            <section aria-label="다른 주와 맞바꾸기" className="flex flex-col gap-2">
              <h3 className="text-muted-foreground flex items-center gap-1.5 text-base">
                <ArrowLeftRight className="size-4 shrink-0" aria-hidden />
                다른 주와 맞바꾸기
              </h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
                {(showAllWeeks ? others : near).map((week) => (
                  <button
                    key={week.date}
                    type="button"
                    disabled={!!busy}
                    aria-busy={busy === `swap ${week.date}` || undefined}
                    className={`${CHIP} aria-busy:bg-accent flex flex-wrap items-center gap-x-2 px-3 text-left`}
                    onClick={skipSecondTap(openedBy, () => void run(`swap ${week.date}`, () => onSwap(week.date)))}
                  >
                    <span className="text-muted-foreground tabular-nums">{shortDateWithDay(week.actual)}</span>
                    <span className="font-semibold">{week.value || '빈칸'}</span>
                  </button>
                ))}
              </div>
              {!showAllWeeks && others.length > near.length && (
                <Button
                  type="button"
                  variant="ghost"
                  className="-ml-2 h-11 self-start px-2 text-base"
                  onClick={() => setShowAllWeeks(true)}
                >
                  다른 주 더 보기
                </Button>
              )}
            </section>
          )}
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!unchanged) void save('save', typed)
            }}
          >
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Label htmlFor="cell-value" className="text-base">
                담당
              </Label>
              <span className="text-muted-foreground text-base">목록에 없는 이름은 직접 써요</span>
            </div>
            <div className="flex gap-2">
              <Input
                ref={input}
                id="cell-value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onFocus={selectAll}
                className="h-11 text-base md:text-base"
              />
              <Button type="submit" className="h-11 text-base" disabled={!!busy || unchanged} pending={busy === 'save'}>
                저장
              </Button>
            </div>
          </form>
          {target.value && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive -ml-2 h-11 self-start px-2 text-base"
              disabled={!!busy}
              pending={busy === 'clear'}
              onClick={skipSecondTap(openedBy, () => void save('clear', ''))}
            >
              칸 비우기
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
