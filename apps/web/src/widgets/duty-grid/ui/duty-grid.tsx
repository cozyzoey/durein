import { ArrowDown, ArrowUp, Download, ListOrdered, Plus, Search, Sparkles, Users } from 'lucide-react'
import { useRouter } from '@tanstack/react-router'
import {
  Fragment,
  lazy,
  memo,
  type RefObject,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'

import {
  actualDate,
  buildGroups,
  filterMine,
  type GridColumn,
  type HiddenDate,
  isMineCell,
  matchesQuery,
  shortRoleName,
  toCsv,
  type UnitMembership,
  valueMap,
} from '@/entities/duty/model/grid'
import { BOARD_LABELS, type BoardId, cellKey, type DutyAssignment, type DutyRole } from '@/entities/duty/model/types'
import { RuleAssistantSheet } from '@/features/rule-run/ui/rule-assistant-sheet'
import { shortDate, shortDateWithDay } from '@durein/platform/dates'
import { currentTap, notify } from '@durein/platform/notify'
import { cn } from '@durein/ui/lib/utils'
import { Badge } from '@durein/ui/badge'
import { Button } from '@durein/ui/button'
import { CornerCell, DataTable, HeadCell, NameCell } from '@durein/ui/data-table'
import { Input } from '@durein/ui/input'

import { scrollToDate, stickyWidth } from '../lib/visible-date'
import { FOCUS_MARGIN, showWhenFocusedByKeyboard } from './keyboard-focus'
import type { CellTarget } from './cell-dialog'
import type { PublishTarget } from './publish-dialog'
import type { RoleDraft } from './role-dialog'

const CellDialog = lazy(() => import('./cell-dialog').then((m) => ({ default: m.CellDialog })))
const RoleDialog = lazy(() => import('./role-dialog').then((m) => ({ default: m.RoleDialog })))
const ColumnMenu = lazy(() => import('./column-menu').then((m) => ({ default: m.ColumnMenu })))
const DateDialogs = lazy(() => import('./date-dialogs').then((m) => ({ default: m.DateDialogs })))
const PublishDialog = lazy(() => import('./publish-dialog').then((m) => ({ default: m.PublishDialog })))
const HiddenDates = lazy(() => import('./hidden-dates').then((m) => ({ default: m.HiddenDates })))

function mutations() {
  return import('@/features/duty-edit/api/mutations')
}

const NO_UNITS: UnitMembership[] = []
const UNSTICK = '@max-xs:left-auto'
const NO_DATES: HiddenDate[] = []
const DOUBLE_TAP_MS = 500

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
  from: string
  to: string
  highlight?: string
  units?: UnitMembership[]
  hiddenDates?: HiddenDate[]
  mineOnly?: boolean
  onOpenPanel?: (panel: 'pools' | 'rules') => void
  onYearChange?: (year: number) => void
  scroller?: RefObject<HTMLDivElement | null>
  startDate?: string
}

function measureColumns(scroller: HTMLElement) {
  const sticky = stickyWidth(scroller)
  return [...scroller.querySelectorAll<HTMLElement>('th[data-date]')].map((th) => ({
    right: th.offsetLeft + th.offsetWidth - sticky,
    year: Number(th.dataset.date?.slice(0, 4)),
  }))
}

export function useVisibleYear(columns: GridColumn[], today: string) {
  return useState(() => Number((columns[0]?.date ?? today).slice(0, 4)))
}

export function BoardTitle({ title, year }: { title: string; year: number }) {
  return (
    <>
      {title}
      <span className="text-muted-foreground ml-2 text-[0.6em] font-bold tabular-nums">{year}년</span>
    </>
  )
}

export const DutyGrid = memo(function DutyGrid(props: DutyGridProps) {
  const {
    boardId,
    roles,
    columns,
    canEdit,
    today,
    from,
    to,
    highlight = '',
    units = NO_UNITS,
    hiddenDates = NO_DATES,
    mineOnly = false,
    onYearChange,
  } = props
  const router = useRouter()
  const [pending, start] = useTransition()
  const editing = canEdit
  const [query, setQuery] = useState('')
  const [values, setValues] = useState(() => valueMap(props.assignments))
  const [cell, setCell] = useState<CellTarget | null>(null)
  const [roleDraft, setRoleDraft] = useState<RoleDraft | null>(null)
  const [dateDialog, setDateDialog] = useState<DateDialogState>(null)
  const [sending, setSending] = useState(false)
  const [publishing, setPublishing] = useState<PublishTarget | null>(null)
  const [blockingTaps, setBlockingTaps] = useState(false)
  const ownScroller = useRef<HTMLDivElement>(null)
  const scroller = props.scroller ?? ownScroller
  const [startDate] = useState(props.startDate)

  useEffect(() => {
    if (!blockingTaps) return
    const timer = setTimeout(() => setBlockingTaps(false), DOUBLE_TAP_MS)
    return () => clearTimeout(timer)
  }, [blockingTaps])

  const [source, setSource] = useState(props.assignments)
  if (source !== props.assignments) {
    setSource(props.assignments)
    setValues(valueMap(props.assignments))
  }

  const groups = useMemo(() => buildGroups(roles, from, to), [roles, from, to])
  const visible = useMemo(() => {
    if (!mineOnly) return { groups, columns }
    const isMine = (roleId: string, date: string) =>
      isMineCell(values.get(cellKey(roleId, date)), date, highlight, units)
    return filterMine(groups, columns, isMine)
  }, [mineOnly, groups, columns, values, highlight, units])
  const changed = useMemo(() => new Set(props.changedKeys), [props.changedKeys])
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

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const target = el
    let measured = measureColumns(target)
    let year = 0
    let frame = 0
    function check() {
      frame = 0
      const left = target.scrollLeft
      const next = (measured.find((c) => c.right > left + 1) ?? measured.at(-1))?.year
      if (next && next !== year) {
        year = next
        onYearChange?.(next)
      }
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(check)
    }
    const resize = new ResizeObserver(() => {
      measured = measureColumns(target)
      onScroll()
    })
    const table = target.querySelector('table')
    if (table) resize.observe(table)
    target.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      resize.disconnect()
      target.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [onYearChange, scroller])

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0, left: 0 })
  }, [mineOnly, scroller])

  useEffect(() => {
    if (scroller.current && startDate) scrollToDate(scroller.current, startDate)
  }, [startDate, scroller])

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

  async function publishFilled(dates: string[]) {
    const startedBy = currentTap()
    setSending(true)
    try {
      const result = await (await mutations()).publishFilledDates(boardId, dates, { from, to })
      if (result.kind === 'unknown') {
        void notify('error', '연결이 끊겨 공개됐는지 알 수 없어요. 새로고침해서 확인해 주세요.')
        return
      }
      if (result.kind === 'published') {
        void notify('success', `${dates.length}주를 공개했어요.`, {
          label: '되돌리기',
          onClick: () => void undoPublish(dates, result.publishedAt),
          startedBy,
        })
      } else {
        void notify('error', '그사이 표가 바뀌어 공개하지 않았어요. 날짜를 다시 확인해 주세요.')
      }
    } catch {
      void notify('error', '공개하지 못했어요.')
    } finally {
      setSending(false)
    }
    refresh()
  }

  function closePublishing() {
    setPublishing(null)
    setBlockingTaps(true)
  }

  async function undoPublish(dates: string[], publishedAt: string) {
    try {
      const undone = await (await mutations()).undoPublish(boardId, dates, publishedAt)
      if (undone === 'unknown') {
        void notify('error', '연결이 끊겨 공개가 취소됐는지 알 수 없어요. 새로고침해서 확인해 주세요.')
        return
      }
      if (undone === dates.length) void notify('success', '공개를 취소했어요.')
      else if (undone > 0)
        void notify('warning', `${undone}주만 공개를 취소했어요. 나머지는 그사이 바뀌어 그대로 두었어요.`)
      else void notify('error', '그사이 공개 상태가 바뀌어 되돌리지 않았어요.')
    } catch {
      void notify('error', '공개를 취소하지 못했어요.')
    }
    refresh()
  }

  async function setHidden(date: string, hidden: boolean) {
    const startedBy = currentTap()
    try {
      await (await mutations()).upsertDate(boardId, date, { skip: hidden })
      if (hidden) {
        void notify('success', `${shortDate(date)} 열을 숨겼어요`, {
          label: '되돌리기',
          onClick: () => void setHidden(date, false),
          startedBy,
        })
      } else {
        void notify('success', `${shortDate(date)} 열을 다시 보여요`)
      }
      refresh()
    } catch {
      void notify('error', hidden ? '열을 숨기지 못했어요.' : '열을 다시 보이지 못했어요.')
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

  const drafts = columns.filter((c) => c.status === 'draft').map((c) => c.date)
  const filledDrafts = drafts.filter((date) => groups.some((g) => g.roles.some((role) => valueAt(role.id, date))))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 md:px-6">
          <div className="relative min-w-[min(12rem,100%)] flex-1 sm:max-w-xs">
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
        <div className="bg-muted/50 flex flex-wrap items-center gap-2 border-y px-4 py-2 md:px-6">
          <span className="text-muted-foreground text-base">
            칸을 눌러 고치고, 날짜를 눌러 공개해요. 공개 전 주는 읽기 화면에 보이지 않아요.
          </span>
          <div className="ml-auto flex flex-wrap gap-2 max-md:[&_button]:scroll-mb-28">
            <RuleAssistantSheet
              board={boardId}
              trigger={
                <Button className="h-11 text-base">
                  <Sparkles /> AI 도우미
                </Button>
              }
            />
            {boardId === 'serving' && (
              <Button variant="outline" className="h-11 text-base" onClick={() => props.onOpenPanel?.('pools')}>
                <Users /> 섬김 담당자
              </Button>
            )}
            <Button variant="outline" className="h-11 text-base" onClick={() => props.onOpenPanel?.('rules')}>
              <ListOrdered /> 배정 규칙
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
            {hiddenDates.length > 0 && (
              <Suspense>
                <HiddenDates dates={hiddenDates} onShow={(date) => void setHidden(date, false)} />
              </Suspense>
            )}
            <Button
              className="h-auto min-h-11 max-w-full text-base whitespace-normal"
              disabled={filledDrafts.length === 0 || pending || sending}
              onClick={() => setPublishing({ dates: filledDrafts, emptyCount: drafts.length - filledDrafts.length })}
            >
              배정한 주 모두 공개 ({filledDrafts.length}주)
            </Button>
          </div>
        </div>
      )}
      <DataTable
        ref={scroller}
        className={cn(
          canEdit
            ? '@container overscroll-y-auto border-t max-md:max-h-[calc(100dvh-12rem)] md:min-h-80 md:flex-1'
            : 'select-none [-webkit-touch-callout:none] max-md:max-h-[calc(100dvh-4.75rem)] max-md:pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:min-h-0 md:flex-1',
        )}
      >
        <thead>
          <tr>
            <CornerCell data-sticky-col className={cn('p-0 font-bold', canEdit && UNSTICK)}>
              <div className="flex h-11 items-center px-3 md:pl-6">역할</div>
            </CornerCell>
            {visible.columns.map((column) => {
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
                <HeadCell
                  key={column.date}
                  data-date={column.date}
                  className="[&:not(:last-child)]:border-r-background min-w-[5.5rem] px-2 py-2 text-center font-normal whitespace-normal [&:not(:last-child)]:border-r"
                >
                  {editing ? (
                    <Suspense fallback={<div className="px-1 py-0.5">{header}</div>}>
                      <ColumnMenu
                        date={column.date}
                        header={header}
                        draft={column.status === 'draft'}
                        onStatus={(status) => changeStatus([column.date], status)}
                        onLabel={() => setDateDialog({ kind: 'label', date: column.date, label: column.label ?? '' })}
                        onHide={() => void setHidden(column.date, true)}
                      />
                    </Suspense>
                  ) : (
                    header
                  )}
                </HeadCell>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {visible.groups.map((group) => (
            <Fragment key={group.name + group.roles[0].id}>
              <tr>
                <NameCell
                  className={cn('bg-background text-primary pt-3 pb-1.5 text-sm font-bold md:pl-6', canEdit && UNSTICK)}
                >
                  {group.name || '기타'}
                </NameCell>
                {group.dayOffset !== 0
                  ? visible.columns.map((column) => (
                      <td
                        key={column.date}
                        className="text-muted-foreground border-r border-b px-2 pt-3 pb-1.5 text-center text-sm last:border-r-0"
                      >
                        {!column.special && shortDateWithDay(actualDate(group.roles[0], column.date))}
                      </td>
                    ))
                  : visible.columns.length > 0 && <td colSpan={visible.columns.length} className="border-b" />}
              </tr>
              {group.roles.map((role) => (
                <tr key={role.id}>
                  <NameCell className={cn('md:pl-6', canEdit && UNSTICK)}>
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
                  </NameCell>
                  {visible.columns.map((column) => {
                    const key = cellKey(role.id, column.date)
                    const assignment = values.get(key)
                    const value = assignment?.value ?? ''
                    const hit = searching && matchesQuery(value, query)
                    const mine = !canEdit && isMineCell(assignment, column.date, highlight, units)
                    const cellClass = cn(
                      'flex min-h-11 w-full items-center justify-center px-2 py-1 whitespace-pre-line',
                      hit && 'bg-highlight text-highlight-foreground font-bold',
                      mine && 'bg-highlight text-highlight-foreground font-bold',
                      editing && 'hover:bg-accent',
                      assignment?.out_of_pool && 'italic',
                    )
                    return (
                      <td
                        key={column.date}
                        className={cn(
                          'relative border-r border-b p-0 text-center last:border-r-0',
                          searching && !hit && 'opacity-35',
                        )}
                      >
                        {editing ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCell({ role, column, value, actual: actualDate(role, column.date, assignment) })
                            }
                            onFocus={showWhenFocusedByKeyboard}
                            className={cn(cellClass, 'scroll-mt-28', FOCUS_MARGIN)}
                          >
                            {value}
                          </button>
                        ) : (
                          <div className={cellClass}>{value}</div>
                        )}
                        {canEdit && changed.has(key) && (
                          <span
                            className="bg-iris pointer-events-none absolute top-1 right-1 size-2 rounded-full"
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
          {visible.groups.length === 0 && (
            <tr>
              <td
                colSpan={visible.columns.length + 1}
                className="text-muted-foreground px-4 py-10 text-center text-base"
              >
                {mineOnly ? '보이는 주에 내 이름이 없어요.' : '역할이 없어요.'}
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
      {canEdit && (
        <div className="text-muted-foreground flex flex-wrap items-center gap-3 px-4 py-2 text-base md:px-6">
          <span className="flex items-center gap-1.5">
            <span className="bg-iris size-2 rounded-full" /> 공개 후 바뀐 칸 (누르면 이력)
          </span>
          <Badge variant="outline">편집자에게만 공개 전 주가 보여요</Badge>
        </div>
      )}

      {blockingTaps && <div aria-hidden className="fixed inset-0 z-50" />}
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
        {publishing && (
          <PublishDialog
            target={publishing}
            onClose={closePublishing}
            onPublish={() => void publishFilled(publishing.dates)}
          />
        )}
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
})

function suggestionsFor(roleId: string, pools: Record<string, string[]>, values: Map<string, DutyAssignment>) {
  const counts = new Map<string, number>()
  for (const assignment of values.values()) {
    if (assignment.role_id === roleId) counts.set(assignment.value, (counts.get(assignment.value) ?? 0) + 1)
  }
  const used = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v)
  return [...new Set([...(pools[roleId] ?? []), ...used])]
}
