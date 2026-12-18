import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'

import { buildGroups, matchesQuery } from '@/entities/duty/model/grid'
import { cellKey, roleActiveOn } from '@/entities/duty/model/types'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { parseIsoDate, shortDate } from '@/shared/lib/dates'
import { cn } from '@/shared/lib/utils'
import { ChoiceTabs } from '@/shared/ui/choice-tabs'
import { DutyGrid, type DutyGridProps } from '@/widgets/duty-grid/ui/duty-grid'

type View = 'week' | 'table'

const VIEWS: { key: View; label: string }[] = [
  { key: 'week', label: '주별' },
  { key: 'table', label: '전체' },
]

function monthDay(date: string) {
  const d = parseIsoDate(date)
  return { m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}

function daysBetween(from: string, to: string) {
  return Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / 86400000)
}

export function DutyViews({ title, actions, ...props }: DutyGridProps & { title: string; actions: ReactNode }) {
  const [view, setView] = useState<View>('week')

  return (
    <>
      <header className="flex items-center gap-1 px-4 pt-5 pb-3 md:gap-2 md:px-8 md:pt-8 md:pb-5 lg:px-12">
        <h1 className="mr-auto text-[28px] font-extrabold tracking-tight whitespace-nowrap md:text-[34px] lg:text-[40px]">
          {title}
        </h1>
        <ChoiceTabs className="w-28 shrink-0 p-0.5 lg:hidden" items={VIEWS} value={view} onChange={setView} />
        {actions}
      </header>
      <div key={view} className="flex min-h-0 flex-1 flex-col lg:hidden">
        {view === 'week' && <WeekView {...props} />}
        {view === 'table' && <TableView {...props} />}
      </div>
      <div className="hidden min-h-0 flex-1 flex-col px-12 lg:flex">
        <TableView {...props} />
      </div>
    </>
  )
}

function WeekView({ boardId, roles, columns, assignments, today, from, to }: DutyGridProps) {
  const { name } = useMyName()
  const initial = columns.find((c) => c.date >= today)?.date ?? columns.at(-1)?.date ?? ''
  const [date, setDate] = useState(initial)
  const chips = useRef<HTMLDivElement>(null)
  const groups = useMemo(() => buildGroups(roles, from, to), [roles, from, to])
  const values = useMemo(() => new Map(assignments.map((a) => [cellKey(a.role_id, a.date), a.value])), [assignments])
  const column = columns.find((c) => c.date === date)

  useEffect(() => {
    chips.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [])

  if (!column) return <p className="text-muted-foreground px-4 py-10 text-center text-base">공개된 주가 없어요.</p>

  const offset = (c: string) => {
    const weeks = Math.round(daysBetween(initial, c) / 7)
    if (weeks === 0) return '이번 주'
    if (weeks === 1) return '다음 주'
    return weeks < 0 ? `${-weeks}주 전` : `${weeks}주 뒤`
  }

  return (
    <div className="flex flex-col">
      <div ref={chips} className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pt-1 pb-5 md:px-8">
        {columns.map((c) => {
          const active = c.date === date
          return (
            <button
              key={c.date}
              type="button"
              aria-pressed={active}
              onClick={() => setDate(c.date)}
              className={cn(
                'press bg-muted flex h-16 min-w-16 shrink-0 flex-col items-center justify-center rounded-2xl px-2',
                active && 'bg-primary text-primary-foreground shadow-[0_6px_16px_rgb(47_98_234/0.28)]',
              )}
            >
              <span className="text-lg font-bold">{shortDate(c.date)}</span>
              <span className="text-base opacity-85">{offset(c.date)}</span>
            </button>
          )
        })}
      </div>
      <div key={date} className="flex flex-col">
        <div className="flex items-baseline gap-2 px-4 pb-2 md:px-8">
          <span className="text-2xl font-extrabold tracking-tight">
            {monthDay(date).m}월 {monthDay(date).d}일
          </span>
          {column.label && <span className="text-primary text-base font-semibold">{column.label}</span>}
        </div>
        <div className="flex flex-col md:grid md:grid-cols-2 md:gap-x-10 md:px-8">
          {groups.map((group) => {
            const rows = group.roles.filter((r) => roleActiveOn(r, date))
            if (rows.length === 0) return null
            return (
              <section
                key={group.name + rows[0].id}
                className="enter [&+&]:border-muted px-4 pt-5 pb-3 md:px-0 [&+&]:border-t-12 md:[&+&]:border-t-0"
              >
                {group.name && <h2 className="text-muted-foreground pb-1 text-base font-bold">{group.name}</h2>}
                {rows.map((role) => {
                  const value = values.get(cellKey(role.id, date)) ?? ''
                  const mine = matchesQuery(value, name)
                  return (
                    <div
                      key={role.id}
                      className={cn(
                        'border-muted grid min-h-12 items-center gap-3 border-t first:border-0',
                        boardId === 'serving' ? 'grid-cols-[6rem_1fr]' : 'grid-cols-[7.5rem_1fr]',
                      )}
                    >
                      <span className="text-muted-foreground text-[17px]">{role.name}</span>
                      <span
                        className={cn(
                          'justify-self-center rounded-lg px-2.5 py-1 text-center text-[17px] font-semibold whitespace-pre-line',
                          mine && 'bg-highlight text-primary',
                          !value && 'text-muted-foreground/60 font-normal',
                        )}
                      >
                        {value || '-'}
                      </span>
                    </div>
                  )
                })}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function TableView(props: DutyGridProps) {
  const { name } = useMyName()
  return (
    <div className="enter overflow-hidden max-md:-mb-[calc(7rem+env(safe-area-inset-bottom))] lg:rounded-[20px] lg:shadow-[0_0_0_1px_var(--color-border)]">
      <DutyGrid {...props} canEdit={false} highlight={name} />
    </div>
  )
}
