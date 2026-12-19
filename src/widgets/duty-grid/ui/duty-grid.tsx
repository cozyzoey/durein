import {
  ArrowDown,
  CalendarCheck,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  ListOrdered,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import { useRouter } from '@tanstack/react-router'
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState, useTransition } from 'react'

import {
  actualDate,
  buildGroups,
  type GridColumn,
  matchesQuery,
  shortRoleName,
  toCsv,
  valueMap,
} from '@/entities/duty/model/grid'
import { PERIOD_LABELS, type Period, periodFor, periodKind } from '@/entities/duty/model/period'
import { BOARD_LABELS, type BoardId, cellKey, type DutyAssignment, type DutyRole } from '@/entities/duty/model/types'
import { RuleAssistantSheet } from '@/features/rule-run/ui/rule-assistant-sheet'
import { shortDate, shortDateWithDay } from '@/shared/lib/dates'
import { useAxisLock } from '@/shared/lib/use-axis-lock'
import { notify } from '@/shared/lib/notify'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui/app-link'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

import type { CellTarget } from './cell-dialog'
import type { RoleDraft } from './role-dialog'

const CellDialog = lazy(() => import('./cell-dialog').then((m) => ({ default: m.CellDialog })))
const RoleDialog = lazy(() => import('./role-dialog').then((m) => ({ default: m.RoleDialog })))
const ColumnMenu = lazy(() => import('./column-menu').then((m) => ({ default: m.ColumnMenu })))
const DateDialogs = lazy(() => import('./date-dialogs').then((m) => ({ default: m.DateDialogs })))

function mutations() {
  return import('@/features/duty-edit/api/mutations')
}

type DateDialogState = { kind: 'label' | 'new'; date: string; label: string } | null

export type DutyGridProps = {
  boardId: BoardId
  roles: DutyRole[]
  columns: GridColumn[]
  assignments: DutyAssignment[]
  changedKeys: string[]
  suggestions: Record<string, string[]>
  canEdit: boolean
  today: string
  year: number
  period: Period
  from: string
  to: string
  highlight?: string
}

function periodHref(base: string, year: number, period: Period) {
  return `${base}?year=${year}&period=${period}`
}

function columnOffset(scroller: HTMLElement, date: string) {
  const th = scroller.querySelector<HTMLElement>(`[data-date="${date}"]`)
  if (!th) return null
  const first = scroller.querySelector<HTMLElement>('[data-sticky-col]')
  return Math.max(th.offsetLeft - (first?.offsetWidth ?? 0), 0)
}

export function DutyGrid(props: DutyGridProps) {
  const { boardId, roles, columns, canEdit, today, year, period, from, to, highlight = '' } = props
  const base = canEdit ? `/roster/${boardId}/edit` : `/roster/${boardId}`
  const router = useRouter()
  const [pending, start] = useTransition()
  const editing = canEdit
  const [query, setQuery] = useState('')
  const [values, setValues] = useState(() => valueMap(props.assignments))
  const [cell, setCell] = useState<CellTarget | null>(null)
  const [roleDraft, setRoleDraft] = useState<RoleDraft | null>(null)
  const [dateDialog, setDateDialog] = useState<DateDialogState>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useAxisLock(scroller)

  const [source, setSource] = useState(props.assignments)
  if (source !== props.assignments) {
    setSource(props.assignments)
    setValues(valueMap(props.assignments))
  }

  const groups = useMemo(() => buildGroups(roles, from, to), [roles, from, to])
  const changed = useMemo(() => new Set(props.changedKeys), [props.changedKeys])
  const currentDate = columns.find((c) => c.date >= today)?.date ?? null
  const searching = query.trim().length > 0

  const matchCount = useMemo(() => {
    if (!searching) return 0
    let count = 0
    for (const group of groups)
      for (const role of group.roles)
        for (const column of columns)
          if (matchesQuery(values.get(cellKey(role.id, column.date))?.value ?? '', query)) count++
    return count
  }, [groups, columns, values, query, searching])

  const [away, setAway] = useState(false)

  useEffect(() => {
    const el = scroller.current
    if (!el || !currentDate) return
    const target = el
    const date = currentDate
    target.dataset.scrollRestorationId = Math.random().toString(36).slice(2)
    target.scrollTop = 0
    target.scrollLeft = columnOffset(target, date) ?? 0
    let frame = 0
    function check() {
      frame = 0
      const left = columnOffset(target, date)
      setAway(left !== null && Math.abs(target.scrollLeft - left) > 48)
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(check)
    }
    target.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      target.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [currentDate])

  function scrollToCurrent() {
    const left = scroller.current && currentDate ? columnOffset(scroller.current, currentDate) : null
    if (left !== null) scroller.current?.scrollTo({ left, behavior: 'smooth' })
  }

  function valueAt(roleId: string, date: string) {
    return values.get(cellKey(roleId, date))?.value ?? ''
  }

  function refresh() {
    start(() => router.invalidate())
  }

  function applyLocal(items: { role_id: string; date: string; value: string }[]) {
    setValues((prev) => {
      const next = new Map(prev)
      for (const item of items) {
        const key = cellKey(item.role_id, item.date)
        if (!item.value) next.delete(key)
        else
          next.set(key, {
            ...(prev.get(key) as DutyAssignment),
            role_id: item.role_id,
            date: item.date,
            value: item.value,
          })
      }
      return next
    })
    refresh()
  }

  async function changeStatus(dates: string[], status: 'draft' | 'published') {
    try {
      await (await mutations()).setDatesStatus(boardId, dates, status)
      void notify('success', status === 'published' ? `${dates.length}주를 공개했어요.` : '공개를 취소했어요.')
      refresh()
    } catch {
      void notify('error', '바꾸지 못했어요.')
    }
  }

  async function saveDate(date: string, patch: { label?: string | null; skip?: boolean }) {
    try {
      await (await mutations()).upsertDate(boardId, date, patch)
      refresh()
    } catch {
      void notify('error', '저장하지 못했어요.')
    }
  }

  async function moveRole(role: DutyRole, delta: -1 | 1) {
    const ordered = [...roles].sort((a, b) => a.sort - b.sort)
    const index = ordered.findIndex((r) => r.id === role.id)
    const target = index + delta
    if (target < 0 || target >= ordered.length) return
    ;[ordered[index], ordered[target]] = [ordered[target], ordered[index]]
    try {
      await (await mutations()).reorderRoles(ordered.map((r, i) => ({ id: r.id, sort: (i + 1) * 10 })))
      refresh()
    } catch {
      void notify('error', '순서를 바꾸지 못했어요.')
    }
  }

  function downloadCsv() {
    const blob = new Blob([toCsv(groups, columns, values)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${BOARD_LABELS[boardId]}-${from}-${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const kind = periodKind(period)
  const drafts = columns.filter((c) => c.status === 'draft').map((c) => c.date)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 md:px-8 lg:px-12">
          <div className="flex items-center rounded-md border">
            <Button asChild variant="ghost" size="icon" className="size-11" aria-label="이전">
              <AppLink
                href={periodHref(
                  base,
                  period === 'y' || period === 'q1' || period === 'h1' ? year - 1 : year,
                  prevPeriod(period),
                )}
              >
                <ChevronLeft />
              </AppLink>
            </Button>
            <span className="min-w-28 text-center text-base font-semibold">
              {year}년 {PERIOD_LABELS[period]}
            </span>
            <Button asChild variant="ghost" size="icon" className="size-11" aria-label="다음">
              <AppLink
                href={periodHref(
                  base,
                  period === 'y' || period === 'q4' || period === 'h2' ? year + 1 : year,
                  nextPeriod(period),
                )}
              >
                <ChevronRight />
              </AppLink>
            </Button>
          </div>
          <div className="flex rounded-md border p-0.5" role="group" aria-label="기간">
            {(['q', 'h', 'y'] as const).map((k) => (
              <AppLink
                key={k}
                href={periodHref(base, year, k === kind ? period : periodFor(k, `${year}-${today.slice(5)}`))}
                className={cn(
                  'flex h-10 items-center rounded px-3 text-base',
                  k === kind ? 'bg-primary text-primary-foreground font-semibold' : 'text-muted-foreground',
                )}
              >
                {k === 'q' ? '분기' : k === 'h' ? '반기' : '1년'}
              </AppLink>
            ))}
          </div>
          <div className="relative min-w-48 flex-1 sm:max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="이름으로 내 섬김 찾기"
              className="h-11 pl-9 text-base"
              aria-label="이름 찾기"
            />
          </div>
          {searching && <span className="text-base font-semibold">{matchCount}칸</span>}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="ghost" className="h-11 text-base" onClick={downloadCsv}>
              <Download /> 엑셀(CSV)
            </Button>
          </div>
        </div>
      )}
      {editing && (
        <div className="bg-muted/50 flex flex-wrap items-center gap-2 border-y px-4 py-2 md:px-8 lg:px-12">
          <span className="text-muted-foreground text-base">
            칸을 눌러 고치고, 날짜를 눌러 공개해요. 공개 전 주는 읽기 화면에 보이지 않아요.
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <RuleAssistantSheet
              board={boardId}
              trigger={
                <Button className="h-11 text-base">
                  <Sparkles /> AI 도우미
                </Button>
              }
            />
            {boardId === 'serving' && (
              <Button asChild variant="outline" className="h-11 text-base">
                <AppLink href="/settings/duty-pools">
                  <Users /> 섬김 담당자
                </AppLink>
              </Button>
            )}
            <Button asChild variant="outline" className="h-11 text-base">
              <AppLink href={`/roster/${boardId}/rules`}>
                <ListOrdered /> 배정 규칙
              </AppLink>
            </Button>
            <Button
              variant="outline"
              className="h-11 text-base"
              onClick={() => setRoleDraft({ board_id: boardId, sort: (roles.at(-1)?.sort ?? 0) + 10 })}
            >
              <Plus /> 역할 추가
            </Button>
            <Button
              variant="outline"
              className="h-11 text-base"
              onClick={() => setDateDialog({ kind: 'new', date: today, label: '' })}
            >
              <Plus /> 특별 날짜 열
            </Button>
            <Button
              className="h-11 text-base"
              disabled={drafts.length === 0 || pending}
              onClick={() => changeStatus(drafts, 'published')}
            >
              보이는 기간 모두 공개 ({drafts.length}주)
            </Button>
          </div>
        </div>
      )}
      <div
        ref={scroller}
        className={cn(
          'relative overflow-auto overscroll-contain',
          canEdit
            ? 'max-h-[calc(100dvh-12rem)] border-t lg:max-h-[calc(100dvh-9rem)]'
            : 'max-h-[calc(100dvh-15rem)] select-none [-webkit-touch-callout:none] max-md:max-h-[calc(100dvh-4.75rem)] max-md:pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:max-h-[calc(100dvh-12rem)]',
        )}
      >
        <table className="min-w-full border-separate border-spacing-0 text-base">
          <thead>
            <tr>
              <th
                data-sticky-col
                className="bg-border border-foreground/15 sticky top-0 left-0 z-30 border-r-2 border-b-2 p-0 text-left font-bold"
              >
                <div className="grid *:[grid-area:1/1]">
                  <div className={cn('flex h-11 items-center px-3 md:pl-8 lg:pl-12', away && 'invisible')}>역할</div>
                  <button
                    type="button"
                    onClick={scrollToCurrent}
                    className={cn('press flex h-11 w-full items-center px-2 md:pl-7 lg:pl-11', !away && 'invisible')}
                  >
                    <span className="bg-primary text-primary-foreground flex h-8 items-center gap-1 rounded-full px-2.5 text-[15px] font-bold whitespace-nowrap shadow-[0_2px_8px_rgb(47_98_234/0.3)]">
                      <CalendarCheck className="size-4" aria-hidden />
                      이번 주
                    </span>
                  </button>
                </div>
              </th>
              {columns.map((column) => {
                const isCurrent = column.date === currentDate
                const isPast = column.date < today && !isCurrent
                const header = (
                  <div className="flex flex-col items-center leading-tight">
                    <span className={cn('font-semibold', column.special && 'text-amber-700')}>
                      {column.special ? shortDateWithDay(column.date) : shortDate(column.date)}
                    </span>
                    {column.label && <span className="text-muted-foreground text-sm">{column.label}</span>}
                    {canEdit && column.status === 'draft' && (
                      <span className="text-muted-foreground text-sm">공개 전</span>
                    )}
                  </div>
                )
                return (
                  <th
                    key={column.date}
                    data-date={column.date}
                    className={cn(
                      'bg-border border-foreground/15 [&:not(:last-child)]:border-r-background sticky top-0 z-20 min-w-[5.5rem] border-b-2 px-2 py-2 font-normal [&:not(:last-child)]:border-r',
                      isCurrent && 'bg-highlight text-primary',
                      isPast && 'text-muted-foreground',
                    )}
                  >
                    {editing ? (
                      <Suspense fallback={header}>
                        <ColumnMenu
                          header={header}
                          draft={column.status === 'draft'}
                          onStatus={(status) => changeStatus([column.date], status)}
                          onLabel={() => setDateDialog({ kind: 'label', date: column.date, label: column.label ?? '' })}
                          onHide={() => saveDate(column.date, { skip: true })}
                        />
                      </Suspense>
                    ) : (
                      header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.name + group.roles[0].id}>
                <tr>
                  <th className="bg-background text-primary border-foreground/15 sticky left-0 z-10 border-r-2 border-b px-3 pt-3 pb-1.5 text-left text-sm font-bold whitespace-nowrap md:pl-8 lg:pl-12">
                    {group.name || '기타'}
                  </th>
                  {group.dayOffset !== 0
                    ? columns.map((column) => (
                        <td
                          key={column.date}
                          className="text-muted-foreground border-r border-b px-2 pt-3 pb-1.5 text-center text-sm last:border-r-0"
                        >
                          {shortDateWithDay(actualDate(group.roles[0], column.date))}
                        </td>
                      ))
                    : columns.length > 0 && <td colSpan={columns.length} className="border-b" />}
                </tr>
                {group.roles.map((role) => (
                  <tr key={role.id}>
                    <th className="bg-muted border-foreground/15 sticky left-0 z-10 border-r-2 border-b px-3 py-1 text-left font-semibold whitespace-nowrap md:pl-8 lg:pl-12">
                      {editing ? (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            className="h-11 flex-1 text-left underline-offset-4 hover:underline"
                            onClick={() => setRoleDraft(role)}
                          >
                            {role.name}
                          </button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11 md:size-9"
                            aria-label="위로"
                            onClick={() => moveRole(role, -1)}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11 md:size-9"
                            aria-label="아래로"
                            onClick={() => moveRole(role, 1)}
                          >
                            <ArrowDown />
                          </Button>
                        </div>
                      ) : (
                        shortRoleName(role)
                      )}
                    </th>
                    {columns.map((column) => {
                      const key = cellKey(role.id, column.date)
                      const assignment = values.get(key)
                      const value = assignment?.value ?? ''
                      const isCurrent = column.date === currentDate
                      const isPast = column.date < today && !isCurrent
                      const hit = searching && matchesQuery(value, query)
                      const mine = !canEdit && matchesQuery(value, highlight)
                      const cellClass = cn(
                        'flex min-h-11 w-full items-center justify-center px-2 py-1 whitespace-pre-line',
                        hit && 'bg-highlight text-highlight-foreground font-bold',
                        mine && 'bg-primary text-primary-foreground rounded-lg font-bold',
                        editing && 'hover:bg-accent',
                        assignment?.out_of_pool && 'italic',
                      )
                      return (
                        <td
                          key={column.date}
                          className={cn(
                            'relative border-r border-b p-0 text-center last:border-r-0',
                            isCurrent && 'bg-highlight/50',
                            isPast && !hit && 'text-muted-foreground',
                            searching && !hit && 'opacity-35',
                          )}
                        >
                          {editing ? (
                            <button
                              type="button"
                              onClick={() =>
                                setCell({ role, column, value, actual: actualDate(role, column.date, assignment) })
                              }
                              className={cellClass}
                            >
                              {value}
                            </button>
                          ) : (
                            <div className={cellClass}>{value}</div>
                          )}
                          {canEdit && changed.has(key) && (
                            <span
                              className="pointer-events-none absolute top-1 right-1 size-2 rounded-full bg-violet-500"
                              aria-label="공개 후 변경됨"
                            />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
            {groups.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="text-muted-foreground px-4 py-10 text-center text-base">
                  역할이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {canEdit && (
        <div className="text-muted-foreground flex flex-wrap items-center gap-3 px-4 py-2 text-base md:px-8 lg:px-12">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-violet-500" /> 공개 후 바뀐 칸 (누르면 이력)
          </span>
          <Badge variant="outline">편집자에게만 공개 전 주가 보여요</Badge>
        </div>
      )}

      <Suspense>
        {cell && (
          <CellDialog
            target={cell}
            onClose={() => setCell(null)}
            editable={editing}
            suggestions={suggestionsFor(cell.role.id, props.suggestions, values)}
            columns={columns}
            valueAt={valueAt}
            onSaved={applyLocal}
          />
        )}
        {roleDraft && <RoleDialog draft={roleDraft} onClose={() => setRoleDraft(null)} onSaved={refresh} />}
        {dateDialog && (
          <DateDialogs
            state={dateDialog}
            onClose={() => setDateDialog(null)}
            onSave={(date, patch) => void saveDate(date, patch)}
          />
        )}
      </Suspense>
    </div>
  )
}

function suggestionsFor(roleId: string, pools: Record<string, string[]>, values: Map<string, DutyAssignment>) {
  const counts = new Map<string, number>()
  for (const assignment of values.values()) {
    if (assignment.role_id === roleId) counts.set(assignment.value, (counts.get(assignment.value) ?? 0) + 1)
  }
  const used = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v)
  return [...new Set([...(pools[roleId] ?? []), ...used])]
}

const ORDER: Period[] = ['q1', 'q2', 'q3', 'q4']

function prevPeriod(period: Period): Period {
  if (period === 'y') return 'y'
  if (period === 'h1') return 'h2'
  if (period === 'h2') return 'h1'
  return ORDER[(ORDER.indexOf(period) + 3) % 4]
}

function nextPeriod(period: Period): Period {
  if (period === 'y') return 'y'
  if (period === 'h1') return 'h2'
  if (period === 'h2') return 'h1'
  return ORDER[(ORDER.indexOf(period) + 1) % 4]
}
