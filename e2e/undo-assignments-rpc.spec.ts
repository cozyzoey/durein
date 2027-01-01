import { randomUUID } from 'node:crypto'

import type { Page } from '@playwright/test'

import {
  addRoles,
  expect,
  holdSql,
  logInAs,
  readAccessToken,
  readJson,
  resetBoards,
  runSql,
  SUPABASE_URL,
  test,
  waitingForLock,
  week,
} from './helpers.ts'

type Item = { role_id: string; date: string; value: string; actual_date?: string | null }

const [FIRST, SECOND] = [week(14), week(15)]
let role = ''

test.beforeEach(() => {
  resetBoards()
  const name = addRoles(1)
  role = runSql(`select id from public.duty_roles where board_id = 'serving' and name = :'name';`, { name })
})

test.afterEach(resetBoards)

async function call(token: string | null, name: string, body: object) {
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  })
  return { ok: response.ok, body: (await response.json()) as unknown }
}

async function tokenOf(page: Page, account: 'pending' | 'editor') {
  await logInAs(page, { role: account })
  return readAccessToken(page)
}

function item(date: string, value: string): Item {
  return { role_id: role, date, value }
}

async function save(token: string, items: Item[], source = 'manual') {
  const { ok, body } = await call(token, 'set_assignments', { p_items: items, p_source: source })
  expect(ok).toBe(true)
  return body as string
}

function undo(token: string | null, set: string, saved: Item[], before: Item[]) {
  return call(token, 'undo_assignments', { p_change_set: set, p_saved: saved, p_before: before })
}

function shown() {
  return readJson<{ date: string; value: string }>(
    `select date, value from public.duty_assignments where role_id = :'role' order by date`,
    { role },
  ).map(({ date, value }) => [date, value])
}

test('로그인하지 않은 사람과 편집 권한이 없는 사람은 되돌리지 못한다', async ({ page }) => {
  runSql(`insert into public.duty_assignments (role_id, date, value) values (:'role', :'date', '나');`, {
    role,
    date: FIRST,
  })
  for (const token of [null, await tokenOf(page, 'pending')]) {
    const result = await undo(token, randomUUID(), [item(FIRST, '나')], [item(FIRST, '가')])
    expect(result).toMatchObject({ ok: false, body: { code: '42501' } })
  }
  expect(shown()).toEqual([[FIRST, '나']])
})

test('맞바꾼 두 칸을 함께 되돌리고 이력에 남긴다', async ({ page }) => {
  const token = await tokenOf(page, 'editor')
  const before = [item(FIRST, '가'), item(SECOND, '나')]
  const swapped = [item(FIRST, '나'), item(SECOND, '가')]
  await save(token, before)
  const set = await save(token, swapped, 'swap')
  const { ok, body } = await undo(token, set, swapped, before)
  expect(ok).toBe(true)
  expect(shown()).toEqual([
    [FIRST, '가'],
    [SECOND, '나'],
  ])
  const logged = readJson(`select source from public.assignment_changes where change_set_id = :'set'`, {
    set: body as string,
  })
  expect(logged).toEqual([{ source: 'revert' }, { source: 'revert' }])
})

test('한 칸이라도 그사이 바뀌었으면, 값이 다시 같아졌어도 두 칸 모두 그대로 둔다', async ({ page }) => {
  const token = await tokenOf(page, 'editor')
  const before = [item(FIRST, '가'), item(SECOND, '나')]
  const swapped = [item(FIRST, '나'), item(SECOND, '가')]
  await save(token, before)
  const set = await save(token, swapped, 'swap')
  await save(token, [item(SECOND, '다')])
  expect(await undo(token, set, swapped, before)).toEqual({ ok: true, body: null })
  expect(shown()).toEqual([
    [FIRST, '나'],
    [SECOND, '다'],
  ])
  await save(token, [item(SECOND, '가')])
  expect(await undo(token, set, swapped, before)).toEqual({ ok: true, body: null })
})

test('다른 저장이 끝나지 않았으면 기다렸다가, 바뀐 칸을 덮어쓰지 않는다', async ({ page }) => {
  const token = await tokenOf(page, 'editor')
  const set = await save(token, [item(FIRST, '가')])
  const cleared = await save(token, [item(FIRST, '')])
  expect(cleared).not.toBe(set)
  const commit = await holdSql(
    `insert into public.duty_assignments (role_id, date, value) values (:'role', :'date', '다른 편집자') returning 1;`,
    { role, date: FIRST },
  )
  const pending = undo(token, cleared, [item(FIRST, '')], [item(FIRST, '가')])
  await expect.poll(waitingForLock).toBe(1)
  await commit()
  expect(await pending).toEqual({ ok: true, body: null })
  expect(shown()).toEqual([[FIRST, '다른 편집자']])
})

test('내가 보던 값이 저장하기 전에 이미 바뀌어 있었으면 옛 값으로 되돌리지 않는다', async ({ page }) => {
  const token = await tokenOf(page, 'editor')
  await save(token, [item(FIRST, '다른 편집자')])
  const set = await save(token, [item(FIRST, '나')])
  expect(await undo(token, set, [item(FIRST, '나')], [item(FIRST, '가')])).toEqual({ ok: true, body: null })
  expect(shown()).toEqual([[FIRST, '나']])
})

test('다른 사람이 먼저 같은 담당자로 바꾸거나 비워 둔 칸은 되돌리지 않는다', async ({ page }) => {
  const token = await tokenOf(page, 'editor')
  for (const value of ['나', '']) {
    await save(token, [item(FIRST, '가')])
    await save(token, [item(FIRST, value)])
    const set = await save(token, [item(FIRST, value)])
    expect(await undo(token, set, [item(FIRST, value)], [item(FIRST, '가')])).toEqual({ ok: true, body: null })
    expect(shown()).toEqual(value ? [[FIRST, value]] : [])
  }
})
