'use client'

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Pencil, Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'

import { actualDate, buildGroups, type GridColumn, matchesQuery, toCsv, valueMap } from '@/entities/duty/model/grid'
import { PERIOD_LABELS, type Period, periodFor, periodKind } from '@/entities/duty/model/period'
import { BOARD_LABELS, type BoardId, cellKey, type DutyAssignment, type DutyRole } from '@/entities/duty/model/types'
import { reorderRoles, setDatesStatus, upsertDate } from '@/features/duty-edit/api/mutations'
import { shortDate, shortDateWithDay } from '@/shared/lib/dates'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Switch } from '@/shared/ui/switch'

import { CellDialog, type CellTarget } from './cell-dialog'
import { RoleDialog, type RoleDraft } from './role-dialog'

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
}

function periodHref(boardId: BoardId, year: number, period: Period) {
  return `/roster/${boardId}?year=${year}&period=${period}`
}

export function DutyGrid(props: DutyGridProps) {
  const { boardId, roles, columns, canEdit, today, year, period, from, to } = props
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState(false)
  const [query, setQuery] = useState('')
  const [values, setValues] = useState(() => valueMap(props.assignments))
  const [cell, setCell] = useState<CellTarget | null>(null)
  const [roleDraft, setRoleDraft] = useState<RoleDraft | null>(null)
  const [labelFor, setLabelFor] = useState<{ date: string; label: string } | null>(null)
  const [newColumn, setNewColumn] = useState<{ date: string; label: string } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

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
        for (const column of columns) if (matchesQuery(values.get(cellKey(role.id, column.date))?.value ?? '', query)) count++
    return count
  }, [groups, columns, values, query, searching])

  useEffect(() => {
    if (!currentDate || !scroller.current) return
    const th = scroller.current.querySelector<HTMLElement>(`[data-date="${currentDate}"]`)
    const first = scroller.current.querySelector<HTMLElement>('[data-sticky-col]')
    if (th) scroller.current.scrollLeft = th.offsetLeft - (first?.offsetWidth ?? 0) - 8
  }, [currentDate])

  function valueAt(roleId: string, date: string) {
    return values.get(cellKey(roleId, date))?.value ?? ''
  }

  function refresh() {
    start(() => router.refresh())
  }

  function applyLocal(items: { role_id: string; date: string; value: string }[]) {
    setValues((prev) => {
      const next = new Map(prev)
      for (const item of items) {
        const key = cellKey(item.role_id, item.date)
        if (!item.value) next.delete(key)
        else next.set(key, { ...(prev.get(key) as DutyAssignment), role_id: item.role_id, date: item.date, value: item.value })
      }
      return next
    })
    refresh()
  }

  async function changeStatus(dates: string[], status: 'draft' | 'published') {
    try {
      await setDatesStatus(boardId, dates, status)
      toast.success(status === 'published' ? `${dates.length}주를 공개했어요.` : '공개를 취소했어요.')
      refresh()
    } catch {
      toast.error('바꾸지 못했어요.')
    }
  }

  async function saveDate(date: string, patch: { label?: string | null; skip?: boolean }) {
    try {
      await upsertDate(boardId, date, patch)
      refresh()
    } catch {
      toast.error('저장하지 못했어요.')
    }
  }

  async function moveRole(role: DutyRole, delta: -1 | 1) {
    const ordered = [...roles].sort((a, b) => a.sort - b.sort)
    const index = ordered.findIndex((r) => r.id === role.id)
    const target = index + delta
    if (target < 0 || target >= ordered.length) return
    ;[ordered[index], ordered[target]] = [ordered[target], ordered[index]]
    try {
      await reorderRoles(ordered.map((r, i) => ({ id: r.id, sort: (i + 1) * 10 })))
      refresh()
    } catch {
      toast.error('순서를 바꾸지 못했어요.')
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
  const groupNames = [...new Set(roles.map((r) => r.group_name).filter(Boolean))]

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3 lg:px-8">
        <div className="flex items-center rounded-md border">
          <Button asChild variant="ghost" size="icon" className="size-11" aria-label="이전">
            <Link href={periodHref(boardId, period === 'y' || period === 'q1' || period === 'h1' ? year - 1 : year, prevPeriod(period))}>
              <ChevronLeft />
            </Link>
          </Button>
          <span className="min-w-28 text-center text-base font-semibold">
            {year}년 {PERIOD_LABELS[period]}
          </span>
          <Button asChild variant="ghost" size="icon" className="size-11" aria-label="다음">
            <Link href={periodHref(boardId, period === 'y' || period === 'q4' || period === 'h2' ? year + 1 : year, nextPeriod(period))}>
              <ChevronRight />
            </Link>
          </Button>
        </div>
        <div className="flex rounded-md border p-0.5" role="group" aria-label="기간">
          {(['q', 'h', 'y'] as const).map((k) => (
            <Link
              key={k}
              href={periodHref(boardId, year, k === kind ? period : periodFor(k, `${year}-${today.slice(5)}`))}
              className={cn(
                'flex h-10 items-center rounded px-3 text-base',
                k === kind ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {k === 'q' ? '분기' : k === 'h' ? '반기' : '1년'}
            </Link>
          ))}
        </div>
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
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
          {canEdit && (
            <label className="flex h-11 items-center gap-2 rounded-md border px-3 text-base">
              <Pencil className="size-4" /> 편집
              <Switch checked={editing} onCheckedChange={setEditing} aria-label="편집 모드" />
            </label>
          )}
        </div>
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-2 border-y bg-muted/50 px-4 py-2 lg:px-8">
          <span className="text-base text-muted-foreground">
            칸을 눌러 고치고, 날짜를 눌러 공개해요. 공개 전 주는 읽기 화면에 보이지 않아요.
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="outline" className="h-11 text-base" onClick={() => setRoleDraft({ board_id: boardId, sort: (roles.at(-1)?.sort ?? 0) + 10 })}>
              <Plus /> 역할 추가
            </Button>
            <Button variant="outline" className="h-11 text-base" onClick={() => setNewColumn({ date: today, label: '' })}>
              <Plus /> 특별 날짜 열
            </Button>
            <Button className="h-11 text-base" disabled={drafts.length === 0 || pending} onClick={() => changeStatus(drafts, 'published')}>
              보이는 기간 모두 공개 ({drafts.length}주)
            </Button>
          </div>
        </div>
      )}
      <div
        ref={scroller}
        className="relative max-h-[calc(100dvh-12rem)] overflow-auto overscroll-contain border-t lg:max-h-[calc(100dvh-9rem)]"
      >
        <table className="border-separate border-spacing-0 text-base">
          <thead>
            <tr>
              <th
                data-sticky-col
                className="sticky top-0 left-0 z-30 min-w-32 border-r border-b bg-background px-3 py-2 text-left font-semibold"
              >
                역할
              </th>
              {columns.map((column) => {
                const isCurrent = column.date === currentDate
                const isPast = column.date < today && !isCurrent
                const header = (
                  <div className="flex flex-col items-center leading-tight">
                    <span className={cn('font-semibold', column.special && 'text-amber-700')}>
                      {column.special ? shortDateWithDay(column.date) : shortDate(column.date)}
                    </span>
                    {column.label && <span className="text-sm text-muted-foreground">{column.label}</span>}
                    {canEdit && column.status === 'draft' && <span className="text-sm text-muted-foreground">공개 전</span>}
                  </div>
                )
                return (
                  <th
                    key={column.date}
                    data-date={column.date}
                    className={cn(
                      'sticky top-0 z-20 min-w-[5.5rem] border-b bg-background px-2 py-2 font-normal',
                      isCurrent && 'bg-highlight',
                      isPast && 'text-muted-foreground',
                    )}
                  >
                    {editing ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger className="w-full rounded px-1 py-0.5 hover:bg-accent">{header}</DropdownMenuTrigger>
                        <DropdownMenuContent className="[&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
                          {column.status === 'draft' ? (
                            <DropdownMenuItem onSelect={() => changeStatus([column.date], 'published')}>이 주 공개</DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onSelect={() => changeStatus([column.date], 'draft')}>공개 취소</DropdownMenuItem>
                          )}
                          <DropdownMenuItem onSelect={() => setLabelFor({ date: column.date, label: column.label ?? '' })}>
                            이름 붙이기
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => saveDate(column.date, { skip: true })}>이 열 숨기기</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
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
                  <th className="sticky left-0 z-10 border-r border-b bg-muted px-3 py-1.5 text-left font-bold">
                    {group.name || '기타'}
                  </th>
                  {group.dayOffset !== 0
                    ? columns.map((column) => (
                        <td key={column.date} className="border-b bg-muted px-2 py-1.5 text-center text-sm text-muted-foreground">
                          {shortDateWithDay(actualDate(group.roles[0], column.date))}
                        </td>
                      ))
                    : columns.length > 0 && <td colSpan={columns.length} className="border-b bg-muted" />}
                </tr>
                {group.roles.map((role) => (
                  <tr key={role.id}>
                    <th className="sticky left-0 z-10 border-r border-b bg-background px-3 py-1 text-left font-medium whitespace-nowrap">
                      {editing ? (
                        <div className="flex items-center gap-0.5">
                          <button type="button" className="h-11 flex-1 text-left underline-offset-4 hover:underline" onClick={() => setRoleDraft(role)}>
                            {role.name}
                          </button>
                          <Button variant="ghost" size="icon" className="size-9" aria-label="위로" onClick={() => moveRole(role, -1)}>
                            <ArrowUp />
                          </Button>
                          <Button variant="ghost" size="icon" className="size-9" aria-label="아래로" onClick={() => moveRole(role, 1)}>
                            <ArrowDown />
                          </Button>
                        </div>
                      ) : (
                        role.name
                      )}
                    </th>
                    {columns.map((column) => {
                      const key = cellKey(role.id, column.date)
                      const assignment = values.get(key)
                      const value = assignment?.value ?? ''
                      const isCurrent = column.date === currentDate
                      const isPast = column.date < today && !isCurrent
                      const hit = searching && matchesQuery(value, query)
                      const interactive = editing || changed.has(key) || !!value
                      return (
                        <td
                          key={column.date}
                          className={cn(
                            'relative border-b p-0 text-center',
                            isCurrent && 'bg-highlight/50',
                            isPast && !hit && 'text-muted-foreground',
                            searching && !hit && 'opacity-35',
                          )}
                        >
                          <button
                            type="button"
                            disabled={!interactive}
                            onClick={() =>
                              setCell({ role, column, value, actual: actualDate(role, column.date, assignment) })
                            }
                            className={cn(
                              'flex min-h-11 w-full items-center justify-center px-2 py-1 whitespace-pre-line',
                              hit && 'bg-highlight font-bold text-highlight-foreground',
                              editing && 'hover:bg-accent',
                              assignment?.out_of_pool && 'italic',
                            )}
                          >
                            {value}
                          </button>
                          {changed.has(key) && (
                            <span className="pointer-events-none absolute top-1 right-1 size-2 rounded-full bg-violet-500" aria-label="공개 후 변경됨" />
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
                <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-base text-muted-foreground">
                  역할이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm text-muted-foreground lg:px-8">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-violet-500" /> 공개 후 바뀐 칸 (누르면 이력)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-highlight" /> 이번 주
        </span>
        {canEdit && <Badge variant="outline">편집자에게만 공개 전 주가 보여요</Badge>}
      </div>

      <CellDialog
        target={cell}
        onClose={() => setCell(null)}
        editable={editing}
        suggestions={cell ? suggestionsFor(cell.role.id, props.suggestions, values) : []}
        columns={columns}
        valueAt={valueAt}
        onSaved={applyLocal}
      />
      <RoleDialog draft={roleDraft} onClose={() => setRoleDraft(null)} onSaved={refresh} groups={groupNames} />
      <Dialog open={!!labelFor} onOpenChange={(open) => !open && setLabelFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">{labelFor && shortDateWithDay(labelFor.date)} 이름</DialogTitle>
          </DialogHeader>
          <Input
            value={labelFor?.label ?? ''}
            onChange={(e) => labelFor && setLabelFor({ ...labelFor, label: e.target.value })}
            placeholder="예: 성탄절, 신년부흥회"
            className="h-11 text-base"
          />
          <DialogFooter>
            <Button
              className="h-11 text-base"
              onClick={() => {
                if (labelFor) void saveDate(labelFor.date, { label: labelFor.label.trim() || null })
                setLabelFor(null)
              }}
            >
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!newColumn} onOpenChange={(open) => !open && setNewColumn(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">특별 날짜 열 추가</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-col-date" className="text-base">
              날짜
            </Label>
            <Input
              id="new-col-date"
              type="date"
              value={newColumn?.date ?? ''}
              onChange={(e) => newColumn && setNewColumn({ ...newColumn, date: e.target.value })}
              className="h-11 text-base"
            />
            <Label htmlFor="new-col-label" className="text-base">
              이름
            </Label>
            <Input
              id="new-col-label"
              value={newColumn?.label ?? ''}
              onChange={(e) => newColumn && setNewColumn({ ...newColumn, label: e.target.value })}
              placeholder="예: 송구영신예배"
              className="h-11 text-base"
            />
          </div>
          <DialogFooter>
            <Button
              className="h-11 text-base"
              disabled={!newColumn?.date}
              onClick={() => {
                if (newColumn) void saveDate(newColumn.date, { label: newColumn.label.trim() || null, skip: false })
                setNewColumn(null)
              }}
            >
              추가
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
