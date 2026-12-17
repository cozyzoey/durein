import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { useScrollHidden } from '@/shared/lib/use-scroll-hidden'
import { cn } from '@/shared/lib/utils'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return { y, m, d }
}

function groupByMonth(dates: string[]) {
  const groups: { key: string; label: string; items: string[] }[] = []
  for (const item of dates) {
    const { y, m } = parts(item)
    const key = `${y}-${m}`
    const last = groups.at(-1)
    if (last?.key === key) last.items.push(item)
    else groups.push({ key, label: `${y}년 ${m}월`, items: [item] })
  }
  return groups
}

export function BulletinDatePicker({ date, dates }: { date: string; dates: string[] }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const index = dates.indexOf(date)
  const older = index >= 0 ? dates[index + 1] : undefined
  const newer = index > 0 ? dates[index - 1] : undefined
  const { m, d } = parts(date)
  const hidden = useScrollHidden()

  function go(target?: string) {
    if (!target) return
    setOpen(false)
    void navigate({ to: '/bulletins/$date', params: { date: target } })
  }

  const first = Math.max(0, Math.min(index - 2, dates.length - 6))
  const chips = dates.slice(first, first + 6)

  return (
    <>
      <div className="mx-auto hidden w-full max-w-320 items-center justify-between gap-4 px-8 pt-8 pb-5 md:flex lg:px-12">
        <h1 className="text-[34px] font-extrabold tracking-tight whitespace-nowrap lg:text-[40px]">주보</h1>
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => go(older)}
            disabled={!older}
            aria-label="이전 주보"
            className="press flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-muted disabled:text-muted-foreground/40"
          >
            <ChevronLeft className="size-5.5" />
          </button>
          <div className="flex min-w-0 gap-2 overflow-x-auto [scrollbar-width:none]">
            {chips.map((item) => {
              const active = item === date
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => go(item)}
                  aria-current={active ? 'date' : undefined}
                  className={cn(
                    'press h-12 min-w-19 shrink-0 rounded-[14px] bg-muted px-3.5 text-[17px] font-semibold text-muted-foreground',
                    active && 'bg-highlight font-bold text-primary shadow-[inset_0_0_0_2px_var(--color-primary)]',
                  )}
                >
                  {parts(item).m}/{parts(item).d}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => go(newer)}
            disabled={!newer}
            aria-label="다음 주보"
            className="press flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-muted disabled:text-muted-foreground/40"
          >
            <ChevronRight className="size-5.5" />
          </button>
        </div>
      </div>
      <div
        className={cn(
          'sticky top-0 z-30 mx-auto flex h-15 w-full max-w-xl items-center justify-between bg-background/80 px-2 backdrop-blur-xl backdrop-saturate-150 transition-[top] duration-300 md:hidden',
          hidden && '-top-16',
        )}
      >
        <button
          type="button"
          onClick={() => go(older)}
          disabled={!older}
          aria-label="이전 주보"
          className="press flex size-11 items-center justify-center rounded-xl disabled:text-muted-foreground/40"
        >
          <ChevronLeft className="size-6" />
        </button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button type="button" aria-label="주보 날짜 고르기" className="press flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-lg font-bold">
              {m}월 {d}일
              <ChevronDown className="size-4.5 text-muted-foreground" />
            </button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="mx-auto max-w-lg gap-0 rounded-t-[28px] border-0 px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" />
            <div className="mb-3 flex items-center justify-between">
              <SheetTitle className="text-[22px] font-bold">주보 고르기</SheetTitle>
              {index !== 0 && dates[0] && (
                <button type="button" onClick={() => go(dates[0])} className="press h-10 rounded-xl bg-highlight px-3.5 text-base font-bold text-primary">
                  최신 주보
                </button>
              )}
            </div>
            <div className="-mx-1 flex max-h-[55dvh] flex-col gap-5 overflow-y-auto px-1 pb-1">
              {groupByMonth(dates).map((group) => (
                <div key={group.key} className="flex flex-col gap-2.5">
                  <span className="text-base font-bold text-muted-foreground">{group.label}</span>
                  <div className="grid grid-cols-4 gap-2">
                    {group.items.map((item) => {
                      const active = item === date
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => go(item)}
                          aria-current={active ? 'date' : undefined}
                          className={cn(
                            'press flex h-16 flex-col items-center justify-center rounded-2xl bg-muted',
                            active && 'bg-primary text-primary-foreground shadow-[0_6px_16px_rgb(47_98_234/0.28)]',
                          )}
                        >
                          <span className="text-lg font-bold">{parts(item).d}일</span>
                          {item === dates[0] && <span className="text-base opacity-85">최신</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </SheetContent>
        </Sheet>
        <button
          type="button"
          onClick={() => go(newer)}
          disabled={!newer}
          aria-label="다음 주보"
          className="press flex size-11 items-center justify-center rounded-xl disabled:text-muted-foreground/40"
        >
          <ChevronRight className="size-6" />
        </button>
      </div>
    </>
  )
}
