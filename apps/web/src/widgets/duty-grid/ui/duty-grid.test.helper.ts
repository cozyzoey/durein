import { act, createElement } from 'react'
import type { Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest'
import { builtinEnvironments } from 'vitest/runtime'

import type { GridColumn } from '@/entities/duty/model/grid'
import type { BoardId, DutyAssignment, DutyRole } from '@/entities/duty/model/types'

type CellItem = { role_id: string; date: string; value: string }

const SUPABASE_URL = 'http://localhost:1'
const SAVE_URL = `${SUPABASE_URL}/rest/v1/rpc/save_assignments`

export const FIRST_WEEK = '2026-12-06'
export const SECOND_WEEK = '2026-12-13'
export const THIRD_WEEK = '2026-12-20'

const COLUMNS: GridColumn[] = [FIRST_WEEK, SECOND_WEEK, THIRD_WEEK].map((date) => ({
  date,
  status: 'published',
  label: null,
  special: false,
}))

let root: Root | null = null
let requests: { url: string; body: string }[] = []
let saveFails = false
let teardown: () => unknown = () => {}

function saveResponse() {
  const [status, body] = saveFails
    ? [403, { code: '42501', message: '권한이 없습니다.' }]
    : [200, { change_set: 'change-set', before: [], after: [] }]
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

export function setupDutyGrid() {
  beforeAll(async () => {
    const environment = await builtinEnvironments['happy-dom'].setup(globalThis, {})
    teardown = () => environment.teardown(globalThis)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubEnv('VITE_SUPABASE_URL', SUPABASE_URL)
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-key')
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      requests.push({ url, body: String(init?.body ?? '') })
      return saveResponse()
    })
    vi.doMock('@tanstack/react-router', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@tanstack/react-router')>()),
      useRouter: () => ({ invalidate: async () => {} }),
    }))
    await Promise.all([import('react-dom/client'), import('./duty-grid'), import('./cell-dialog')])
    await Promise.all([import('./column-menu'), import('@/features/duty-edit/api/mutations')])
  }, 60_000)

  beforeEach(() => {
    requests = []
    saveFails = false
  })

  afterEach(async () => {
    await act(async () => root?.unmount())
    root = null
    document.body.replaceChildren()
    expect(requests.filter((request) => request.url !== SAVE_URL)).toEqual([])
  })

  afterAll(async () => {
    vi.doUnmock('@tanstack/react-router')
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    await teardown()
  })
}

export function failSaves() {
  saveFails = true
}

export function savedItems(): CellItem[][] {
  return requests
    .filter((request) => request.url === SAVE_URL)
    .map((request) => (JSON.parse(request.body) as { p_items: CellItem[] }).p_items)
}

export function makeRole(id: string, name: string, board: BoardId = 'serving'): DutyRole {
  return {
    id,
    board_id: board,
    name,
    group_name: '',
    day_offset: 0,
    bulletin_week_offset: 0,
    scheduled: true,
    sort: 10,
    valid_from: null,
    valid_to: null,
  }
}

export function makeAssignment(role: DutyRole, date: string, value: string): DutyAssignment {
  return {
    id: `${role.id}-${date}`,
    role_id: role.id,
    date,
    value,
    person_ids: [],
    unit_id: null,
    original_unit_id: null,
    actual_date: null,
    out_of_pool: false,
    updated_at: '2026-12-01T00:00:00Z',
  }
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function waitUntil(check: () => void) {
  await vi.waitFor(async () => {
    await settle()
    check()
  })
}

export async function renderGrid({
  role,
  assignments,
  suggestions = [],
  canEdit = true,
}: {
  role: DutyRole
  assignments: DutyAssignment[]
  suggestions?: string[]
  canEdit?: boolean
}) {
  const [{ createRoot }, { DutyGrid }] = await Promise.all([import('react-dom/client'), import('./duty-grid')])
  const container = document.body.appendChild(document.createElement('div'))
  const mounted = createRoot(container)
  root = mounted
  await act(async () =>
    mounted.render(
      createElement(DutyGrid, {
        boardId: role.board_id,
        roles: [role],
        columns: COLUMNS,
        assignments,
        changedKeys: [],
        suggestions: { [role.id]: suggestions.map((name) => ({ name })) },
        canEdit,
        today: FIRST_WEEK,
        from: FIRST_WEEK,
        to: THIRD_WEEK,
      }),
    ),
  )
  await settle()
}

export function tableCell(date: string) {
  const heads = [...document.querySelectorAll('thead tr > *')]
  const column = heads.findIndex((head) => head.getAttribute('data-date') === date)
  const row = document.querySelector('tbody tr:nth-child(2)')
  const content = row?.children[column]?.firstElementChild
  if (column < 1 || !content) throw new Error(`${date} 칸이 표에 없다`)
  return content as HTMLElement
}

export function dialog() {
  return document.querySelector<HTMLElement>('[role="dialog"]')
}

export function dialogButton(name: string) {
  const buttons = [...(dialog()?.querySelectorAll('button') ?? [])]
  return buttons.find((button) => (button.getAttribute('aria-label') ?? button.textContent) === name)
}

function requireButton(name: string) {
  const button = dialogButton(name)
  if (!button) throw new Error(`편집 창에 '${name}' 버튼이 없다`)
  return button
}

export function saveButton() {
  return requireButton('저장')
}

export function nameInput() {
  const input = dialog()?.querySelector<HTMLInputElement>('input#cell-value')
  if (!input) throw new Error('편집 창에 담당 입력란이 없다')
  return input
}

export async function click(element: HTMLElement) {
  await act(async () => element.click())
  await settle()
}

export async function clickButton(name: string) {
  await click(requireButton(name))
}

export async function openCell(date: string) {
  await click(tableCell(date))
  await waitUntil(() => expect(dialog()).not.toBeNull())
}

export async function closeDialog() {
  await clickButton('닫기')
  await waitForClose()
}

export async function waitForClose() {
  await waitUntil(() => expect(dialog()).toBeNull())
}

export async function waitForSaveFailure() {
  await waitUntil(() => {
    expect(savedItems()).toHaveLength(1)
    expect(dialog()?.querySelector('[aria-busy="true"]')).toBeNull()
  })
}

export async function typeName(value: string) {
  const input = nameInput()
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setValue?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
