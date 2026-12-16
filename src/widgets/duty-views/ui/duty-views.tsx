import { useEffect, useMemo, useRef, useState } from 'react'

import { actualDate, buildGroups, matchesQuery } from '@/entities/duty/model/grid'
import { BOARD_LABELS, cellKey, roleActiveOn } from '@/entities/duty/model/types'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { parseIsoDate, shortDate } from '@/shared/lib/dates'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui/app-link'
import { DutyGrid, type DutyGridProps } from '@/widgets/duty-grid/ui/duty-grid'

type View = 'mine' | 'week' | 'table'

const VIEWS: { key: View; label: (word: string) => string }[] = [
  { key: 'mine', label: (word) => `내 ${word}` },
  { key: 'week', label: () => '주별' },
  { key: 'table', label: () => '전체 보기' },
]

function monthDay(date: string) {
  const d = parseIsoDate(date)
  return { m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}

function daysBetween(from: string, to: string) {
  return Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / 86400000)
}

export function DutyViews(props: DutyGridProps) {
  const [view, setView] = useState<View>('mine')
  const word = props.boardId === 'serving' ? '섬김' : '봉사'
  const index = VIEWS.findIndex((v) => v.key === view)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pb-3">
        <div role="tablist" className="relative grid grid-cols-3 rounded-2xl bg-border p-1">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-card shadow-[0_1px_3px_rgb(25_31_40/0.12)] transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            style={{ transform: `translateX(${index * 100}%)` }}
          />
          {VIEWS.map((v) => (
            <button
              key={v.key}
              role="tab"
              aria-selected={v.key === view}
              onClick={() => setView(v.key)}
              className={cn('relative h-10 text-base font-medium text-muted-foreground', v.key === view && 'font-bold text-foreground')}
            >
              {v.label(word)}
            </button>
          ))}
        </div>
      </div>
      {view === 'mine' && <MineView {...props} word={word} />}
      {view === 'week' && <WeekView {...props} />}
      {view === 'table' && <TableView {...props} />}
    </div>
  )
}

function MineView({ roles, assignments, today, boardId, word }: DutyGridProps & { word: string }) {
  const { name, fromAccount } = useMyName()
  const [showPast, setShowPast] = useState(false)
  const items = useMemo(() => {
    if (!name) return []
    const byId = new Map(roles.map((r) => [r.id, r]))
    return assignments.flatMap((a) => {
      const role = byId.get(a.role_id)
      if (!role || !matchesQuery(a.value, name)) return []
      return [{ key: a.id, date: actualDate(role, a.date, a), role: role.name, group: role.group_name }]
    })
  }, [roles, assignments, name])
  const upcoming = items.filter((i) => i.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const past = items.filter((i) => i.date < today).sort((a, b) => b.date.localeCompare(a.date))

  if (!name) {
    return (
      <div className="px-5">
        <div className="card enter flex flex-col items-center gap-2 px-5 py-7 text-center">
          <span className="text-xl font-bold">이름을 알려 주세요</span>
          <span className="text-base text-muted-foreground">{BOARD_LABELS[boardId]}에서 내 이름을 찾아 드려요</span>
          <NameSheet
            trigger={
              <button type="button" className="press mt-2 h-12 rounded-2xl bg-primary px-5.5 text-base font-bold text-primary-foreground">
                이름 입력하기
              </button>
            }
          />
        </div>
      </div>
    )
  }

  const next = upcoming[0]
  const rename = fromAccount ? (
    <AppLink href="/me" className="press flex h-9 items-center text-base text-muted-foreground">
      내 정보
    </AppLink>
  ) : (
    <NameSheet
      trigger={
        <button type="button" className="press h-9 text-base text-muted-foreground">
          이름 바꾸기
        </button>
      }
    />
  )

  return (
    <div className="flex flex-col gap-3 px-5">
      {next ? (
        <section className="enter relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#dfe8fd_0%,var(--color-primary)_45%,#2246a8_100%)] p-5.5 text-primary-foreground shadow-[0_12px_32px_rgb(47_98_234/0.28)]">
          <div className="hero-light pointer-events-none absolute -top-28 -right-20 size-65 rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.35),transparent_70%)]" />
          <div className="relative flex flex-col gap-1">
            <span className="text-base opacity-90">
              {name}님의 다음 {word}
            </span>
            <span className="text-[34px] font-extrabold tracking-tight">
              {daysBetween(today, next.date) === 0 ? '오늘' : `${daysBetween(today, next.date)}일 뒤`}
            </span>
            <span className="text-[17px] font-semibold">
              {monthDay(next.date).m}월 {monthDay(next.date).d}일 · {[next.group, next.role].filter(Boolean).join(' ')}
            </span>
          </div>
        </section>
      ) : (
        <div className="card enter px-5 py-6 text-center text-base text-muted-foreground">
          {name}님의 다가오는 {word}이 아직 없어요
        </div>
      )}
      {upcoming.length > 0 && (
        <section className="card enter py-2">
          <div className="flex items-center justify-between px-5 pt-3 pb-1">
            <h2 className="text-lg font-bold">다가오는 {word}</h2>
            {rename}
          </div>
          {upcoming.map((item, i) => (
            <div key={item.key} className="flex items-center gap-3.5 px-5 py-3">
              <span
                className={cn(
                  'flex size-13 shrink-0 flex-col items-center justify-center rounded-2xl bg-muted leading-tight',
                  i === 0 && 'bg-primary text-primary-foreground',
                )}
              >
                <span className="text-lg font-extrabold">{monthDay(item.date).d}</span>
                <span className="text-base">{monthDay(item.date).m}월</span>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[17px] font-bold">{item.role}</span>
                {item.group && <span className="text-base text-muted-foreground">{item.group}</span>}
              </span>
            </div>
          ))}
        </section>
      )}
      {upcoming.length === 0 && <div className="flex justify-end px-1">{rename}</div>}
      {past.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowPast(!showPast)}
            aria-expanded={showPast}
            className="press card enter flex items-center justify-between px-5 py-4.5 text-[17px] font-semibold"
          >
            <span>
              지난 {word} {past.length}번
            </span>
            <span className="text-base font-normal text-muted-foreground">{showPast ? '접기' : '펼치기'}</span>
          </button>
          {showPast && (
            <div className="card enter px-5 py-2">
              {past.map((item) => (
                <div key={item.key} className="flex min-h-12 items-center justify-between border-t border-muted text-base first:border-0">
                  <span className="text-muted-foreground">
                    {monthDay(item.date).m}월 {monthDay(item.date).d}일
                  </span>
                  <span className="font-semibold">{[item.group, item.role].filter(Boolean).join(' ')}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function WeekView({ roles, columns, assignments, today, from, to }: DutyGridProps) {
  const { name } = useMyName()
  const initial = columns.find((c) => c.date >= today)?.date ?? columns.at(-1)?.date ?? ''
  const [date, setDate] = useState(initial)
  const chips = useRef<HTMLDivElement>(null)
  const groups = useMemo(() => buildGroups(roles, from, to), [roles, from, to])
  const values = useMemo(() => new Map(assignments.map((a) => [cellKey(a.role_id, a.date), a.value])), [assignments])
  const column = columns.find((c) => c.date === date)

  useEffect(() => {
    chips.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [])

  if (!column) return <p className="px-5 py-10 text-center text-base text-muted-foreground">공개된 주가 없어요.</p>

  const offset = (c: string) => {
    const weeks = Math.round(daysBetween(initial, c) / 7)
    if (weeks === 0) return '이번 주'
    if (weeks === 1) return '다음 주'
    return weeks < 0 ? `${-weeks}주 전` : `${weeks}주 뒤`
  }

  return (
    <div className="flex flex-col">
      <div ref={chips} className="flex gap-2 overflow-x-auto px-5 pt-1 pb-3.5 [scrollbar-width:none]">
        {columns.map((c) => {
          const active = c.date === date
          return (
            <button
              key={c.date}
              type="button"
              aria-pressed={active}
              onClick={() => setDate(c.date)}
              className={cn(
                'press flex h-16 min-w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-card px-2 shadow-[0_1px_2px_rgb(25_31_40/0.06)]',
                active && 'bg-primary text-primary-foreground shadow-[0_6px_16px_rgb(47_98_234/0.28)]',
              )}
            >
              <span className="text-lg font-bold">{shortDate(c.date)}</span>
              <span className="text-base opacity-85">{offset(c.date)}</span>
            </button>
          )
        })}
      </div>
      <div key={date} className="flex flex-col gap-3 px-5">
        <div className="flex items-baseline gap-2">
          <span className="text-[22px] font-bold">
            {monthDay(date).m}월 {monthDay(date).d}일
          </span>
          {column.label && <span className="text-base font-semibold text-primary">{column.label}</span>}
        </div>
        {groups.map((group) => {
          const rows = group.roles.filter((r) => roleActiveOn(r, date))
          if (rows.length === 0) return null
          return (
            <section key={group.name + rows[0].id} className="card enter px-5 py-2">
              {group.name && <h2 className="pt-2.5 pb-1 text-base font-bold text-muted-foreground">{group.name}</h2>}
              {rows.map((role) => {
                const value = values.get(cellKey(role.id, date)) ?? ''
                const mine = matchesQuery(value, name)
                return (
                  <div key={role.id} className="flex min-h-12 items-center justify-between gap-3 border-t border-muted first:border-0">
                    <span className="text-[17px]">{role.name}</span>
                    <span
                      className={cn(
                        'rounded-lg px-2.5 py-1 text-right text-[17px] font-semibold whitespace-pre-line',
                        mine && 'bg-highlight text-primary',
                        !value && 'font-normal text-muted-foreground/60',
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
  )
}

function TableView(props: DutyGridProps) {
  const { name } = useMyName()
  return (
    <div className="card enter mx-5 overflow-hidden">
      <DutyGrid {...props} canEdit={false} highlight={name} />
    </div>
  )
}
