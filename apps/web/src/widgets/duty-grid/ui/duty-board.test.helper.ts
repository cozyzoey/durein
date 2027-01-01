import { act, createElement, Fragment } from 'react'
import type { Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest'
import { builtinEnvironments } from 'vitest/runtime'

import { buildGroups, holidaysBetween } from '@/entities/duty/model/grid'
import { cellKey, type DutyAssignment, type DutyDate, type DutyRole } from '@/entities/duty/model/types'
import { addDays, sundaysBetween } from '@durein/platform/dates'

type Write = { path: string; body: Record<string, unknown> }
type SaveFailure = 'forbidden' | 'missing' | 'offline' | 'lost'
type DateRow = Pick<DutyDate, 'date' | 'status' | 'label' | 'skip'>

const SUPABASE_URL = 'http://localhost:1'
const BOARD = 'serving'
const TODAY = '2026-12-06'
const LAST_DAY = addDays(TODAY, 26 * 7)

export const FIRST_WEEK = '2026-12-13'
export const SECOND_WEEK = '2026-12-20'
export const THIRD_WEEK = '2026-12-27'

export const usher = makeRole('usher', '안내', true)
export const unlistedRole = makeRole('unlisted', '표에 없는 역할', false)

let root: Root | null = null
let roles: DutyRole[] = []
let publishes = 0
let dates = new Map<string, DutyDate>()
let assignments = new Map<string, DutyAssignment>()
let writes: Write[] = []
let failure: SaveFailure | null = null
let beforeSave: (() => void) | null = null
let teardown: () => unknown = () => {}

function makeRole(id: string, name: string, scheduled: boolean): DutyRole {
  return {
    id,
    board_id: BOARD,
    name,
    group_name: '',
    day_offset: 0,
    bulletin_week_offset: 0,
    scheduled,
    sort: 10,
    valid_from: null,
    valid_to: null,
  }
}

function nextPublishTime() {
  return `2026-12-06T00:00:${String(++publishes).padStart(2, '0')}.000001+00:00`
}

function dateRow(date: string): DutyDate {
  return dates.get(date) ?? { board_id: BOARD, date, status: 'draft', label: null, skip: false, published_at: null }
}

function assign(roleId: string, date: string, value: string) {
  assignments.set(cellKey(roleId, date), {
    id: `${roleId}-${date}`,
    role_id: roleId,
    date,
    value,
    person_ids: [],
    unit_id: null,
    original_unit_id: null,
    actual_date: null,
    out_of_pool: false,
    updated_at: '2026-12-01T00:00:00Z',
  })
}

function readTable(path: string) {
  const tables: Record<string, unknown[]> = {
    duty_dates: [...dates.values()],
    duty_roles: roles,
    duty_assignments: [...assignments.values()],
    assignment_changes: [],
    duty_role_candidates: [],
  }
  if (!tables[path]) throw new Error(`시험 서버에 없는 표를 읽었다: ${path}`)
  return tables[path]
}

function publishFilled({ p_dates, p_from, p_to }: { p_dates: string[]; p_from: string; p_to: string }) {
  const shown = buildGroups(roles, p_from, p_to).flatMap((group) => group.roles)
  const ready = p_dates.every((date) => {
    const { status, skip } = dateRow(date)
    return status === 'draft' && !skip && shown.some((role) => assignments.has(cellKey(role.id, date)))
  })
  if (!ready) return null
  const published_at = nextPublishTime()
  for (const date of p_dates) dates.set(date, { ...dateRow(date), status: 'published', published_at })
  return published_at
}

function undoPublish(filters: URLSearchParams) {
  const asked = [...dates.values()].filter(
    (row) => filters.get('date')?.includes(row.date) && filters.get('published_at') === `eq.${row.published_at}`,
  )
  for (const row of asked) dates.set(row.date, { ...row, status: 'draft', published_at: null })
  return asked.map(({ date }) => ({ date }))
}

function applyWrite({ path, body }: Write) {
  if (path === 'rpc/set_duty_dates_status') {
    const { p_dates, p_status } = body as { p_dates: string[]; p_status: DutyDate['status'] }
    for (const date of p_dates) dates.set(date, { ...dateRow(date), status: p_status })
  } else if (path === 'rpc/save_assignments') {
    for (const item of body.p_items as { role_id: string; date: string; value: string }[]) {
      if (item.value) assign(item.role_id, item.date, item.value)
      else assignments.delete(cellKey(item.role_id, item.date))
    }
  } else if (path === 'duty_dates') {
    const date = String(body.date)
    dates.set(date, { ...dateRow(date), ...(body as Partial<DutyDate>) })
  } else {
    throw new Error(`시험 서버에 없는 저장 요청이다: ${path}`)
  }
}

function respond(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

async function serve(input: string | URL | Request, init?: RequestInit) {
  const url = new URL(input instanceof Request ? input.url : String(input))
  const path = url.pathname.replace('/rest/v1/', '')
  if ((init?.method ?? 'GET') === 'GET') return respond(200, readTable(path))
  const parsed = JSON.parse(String(init?.body)) as Write['body'] | Write['body'][]
  const write = { path, body: Array.isArray(parsed) ? parsed[0] : parsed }
  writes.push(write)
  beforeSave?.()
  beforeSave = null
  if (failure === 'forbidden') return respond(403, { code: '42501', message: '권한이 없습니다.' })
  if (failure === 'missing') return respond(404, { code: 'PGRST202', message: '함수가 없습니다.' })
  if (failure === 'offline') throw new TypeError('Failed to fetch')
  let result: unknown = null
  if (path === 'rpc/publish_filled_dates') {
    result = publishFilled(write.body as Parameters<typeof publishFilled>[0])
    if (!result) return respond(409, { code: 'PT409', message: 'duty dates changed' })
  } else if (init?.method === 'PATCH') result = undoPublish(url.searchParams)
  else applyWrite(write)
  if (failure === 'lost') throw new TypeError('Failed to fetch')
  return respond(200, result)
}

export function setupDutyBoard() {
  beforeAll(async () => {
    const environment = await builtinEnvironments['happy-dom'].setup(globalThis, {})
    teardown = () => environment.teardown(globalThis)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubEnv('VITE_SUPABASE_URL', SUPABASE_URL)
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-key')
    vi.stubGlobal('fetch', serve)
    vi.doMock('@tanstack/react-router', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@tanstack/react-router')>()),
      useRouter: () => ({ invalidate: drawBoard }),
    }))
    await Promise.all([import('react-dom/client'), import('./duty-grid'), import('./cell-dialog')])
    await Promise.all([import('./column-menu'), import('./date-dialogs'), import('@durein/ui/sonner')])
    await import('@/features/duty-edit/api/mutations')
  }, 60_000)

  beforeEach(() => {
    const columns = [...sundaysBetween(TODAY, LAST_DAY), ...holidaysBetween(TODAY, LAST_DAY).keys()]
    dates = new Map()
    dates = new Map(columns.map((date) => [date, { ...dateRow(date), status: 'published' }]))
    roles = [usher, unlistedRole]
    assignments = new Map()
    writes = []
    failure = null
    beforeSave = null
  })

  afterEach(async () => {
    const { toast } = await import('sonner')
    await act(async () => {
      toast.dismiss()
      root?.unmount()
    })
    root = null
    document.body.replaceChildren()
  })

  afterAll(async () => {
    vi.doUnmock('@tanstack/react-router')
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    await teardown()
  })
}

export function setWeek(date: string, week: Partial<DateRow> & { usher?: string; unlisted?: string }) {
  const { usher: name, unlisted, ...row } = week
  dates.set(date, { ...dateRow(date), ...row })
  if (name) assign(usher.id, date, name)
  else if (name === '') assignments.delete(cellKey(usher.id, date))
  if (unlisted) assign(unlistedRole.id, date, unlisted)
}

export function endRole(role: DutyRole, valid_to: string) {
  roles = roles.map((saved) => (saved.id === role.id ? { ...saved, valid_to } : saved))
}

export function republishElsewhere(date: string) {
  dates.set(date, { ...dateRow(date), status: 'published', published_at: nextPublishTime() })
}

export function savedWeek(date: string) {
  const { status, label, skip } = dateRow(date)
  return { status, label, skip }
}

export function savedDates() {
  return Object.fromEntries([...dates.keys()].sort().map((date) => [date, savedWeek(date)]))
}

export function sentWrites() {
  return writes
}

export function failSaves(kind: SaveFailure | null = 'forbidden') {
  failure = kind
}

export function beforeNextSave(change: () => void) {
  beforeSave = change
}

async function drawBoard() {
  const current = root
  const [{ loadBoard }, { createClient }, { DutyGrid }, { Toaster }] = await Promise.all([
    import('@/entities/duty/api/load-board'),
    import('@durein/platform/supabase/client'),
    import('./duty-grid'),
    import('@durein/ui/sonner'),
  ])
  const data = await loadBoard(createClient(), BOARD, TODAY, 'edit')
  if (current !== root) return
  root?.render(
    createElement(Fragment, null, createElement(DutyGrid, { ...data, canEdit: true }), createElement(Toaster)),
  )
}

export async function openBoard() {
  const { createRoot } = await import('react-dom/client')
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(drawBoard)
  await waitUntil(() => expect(document.querySelector('th[data-date] button')).not.toBeNull())
}

export async function waitUntil(check: () => void) {
  await vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    check()
  })
}

export async function press(element: Element | null | undefined) {
  if (!element) throw new Error('누를 것이 화면에 없다')
  await act(async () => {
    const options = { bubbles: true, cancelable: true, button: 0 }
    element.dispatchEvent(new PointerEvent('pointerdown', options))
    element.dispatchEvent(new PointerEvent('pointerup', options))
    ;(element as HTMLElement).click()
  })
  await waitUntil(() => {})
}

export function header(date: string) {
  return document.querySelector(`th[data-date="${date}"]`)
}

export function cell(date: string) {
  const index = [...document.querySelectorAll('thead tr > *')].findIndex((th) => th.getAttribute('data-date') === date)
  return document.querySelector('tbody tr:nth-child(2)')?.children[index]?.querySelector('button')
}

export function dialog() {
  return document.querySelector('[role="alertdialog"], [role="dialog"]')
}

export function button(name: string | RegExp, scope: ParentNode | null = document) {
  return [...(scope?.querySelectorAll<HTMLButtonElement>('button, [role="menuitem"]') ?? [])].find((element) => {
    const text = (element.textContent ?? '').trim()
    return typeof name === 'string' ? text === name : name.test(text)
  })
}

export async function pressButton(name: string | RegExp, scope?: ParentNode | null) {
  const target = button(name, scope)
  expect(target, `'${name}' 단추`).toBeDefined()
  await press(target)
}

export async function chooseFromDateMenu(date: string, item: string) {
  await press(header(date)?.querySelector('button'))
  await waitUntil(() => expect(button(item), `날짜 메뉴의 '${item}'`).toBeDefined())
  await pressButton(item)
}

export async function type(input: Element | null | undefined, value: string) {
  if (!input) throw new Error('입력란이 화면에 없다')
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setValue?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export function toasts(kind: 'success' | 'error') {
  return [...document.querySelectorAll(`[data-sonner-toast][data-type="${kind}"]`)]
}

export function undoButton() {
  return [...document.querySelectorAll('[data-sonner-toast] button')].find((b) => b.textContent === '되돌리기')
}

export async function expectOnlyErrorAfter(action: () => Promise<void>) {
  const before = toasts('success')
  await action()
  await waitUntil(() => expect(toasts('error'), '오류 알림').toHaveLength(1))
  expect(
    toasts('success').filter((toast) => !before.includes(toast)),
    '실패 뒤에 나온 완료 알림',
  ).toEqual([])
}
