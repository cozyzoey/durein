import type { Page } from '@playwright/test'

import {
  expect,
  holdSql,
  logIn,
  newEmail,
  readAccessToken,
  type Role,
  runSql,
  SUPABASE_URL,
  test,
  waitingForLock,
} from './helpers.ts'

type Account = { id: string; token: string }

function setRole(id: string, role: Role) {
  runSql(`update public.profiles set role = :'role' where id = :'id';`, { id, role })
}

function savedRole({ id }: Pick<Account, 'id'>) {
  return runSql(`select role from public.profiles where id = :'id';`, { id })
}

async function addAccount(page: Page, role: Role): Promise<Account> {
  const email = newEmail(role)
  await page.context().clearCookies()
  await logIn(page, email)
  const id = runSql(`select id from auth.users where email = :'email';`, { email })
  setRole(id, role)
  return { id, token: await readAccessToken(page) }
}

function addTarget(role: Role) {
  const id = runSql(
    `insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email', now(), now())
      returning id;`,
    { email: newEmail('target') },
  )
  setRole(id, role)
  return { id }
}

async function requestRpc(name: string, token: string | null, values: Record<string, string>) {
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
  return fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: key,
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(values),
  })
}

async function callRpc(...request: Parameters<typeof requestRpc>) {
  const response = await requestRpc(...request)
  return response.ok ? 'ok' : ((await response.json()) as { code: string }).code
}

function changeRole(token: string | null, { id }: Pick<Account, 'id'>, from: Role, to: Role) {
  return callRpc('admin_change_member_role', token, { p_user_id: id, p_from: from, p_to: to })
}

function overwriteRole(token: string | null, { id }: Pick<Account, 'id'>, to: Role) {
  return callRpc('admin_set_member_role', token, { p_user_id: id, p_role: to })
}

test('관리자만 권한을 바꾸고 자기 관리자 권한은 내리지 못한다', async ({ page }) => {
  const target = addTarget('pending')
  const editor = await addAccount(page, 'editor')
  const others = []
  for (const role of ['pending', 'reader', 'rejected'] as const) others.push((await addAccount(page, role)).token)
  const admin = await addAccount(page, 'admin')
  for (const token of [null, ...others, editor.token]) {
    expect(await changeRole(token, target, 'pending', 'admin')).toBe('42501')
  }
  expect(await changeRole(editor.token, editor, 'editor', 'admin')).toBe('42501')
  expect(await changeRole(admin.token, admin, 'admin', 'editor')).toBe('22023')
  expect([target, editor, admin].map(savedRole)).toEqual(['pending', 'editor', 'admin'])
  expect(await changeRole(admin.token, target, 'pending', 'editor')).toBe('ok')
  expect(savedRole(target)).toBe('editor')
})

test('저장하는 사이 다른 관리자가 바꾼 권한은 덮어쓰지 않는다', async ({ page }) => {
  const admin = await addAccount(page, 'admin')
  const target = addTarget('editor')
  const commit = await holdSql(
    `update public.profiles set role = 'pending' where id = :'id' returning 'changed';`,
    target,
  )
  const saving = changeRole(admin.token, target, 'editor', 'admin')
  await expect.poll(waitingForLock).toBe(1)
  await commit()
  expect(await saving).toBe('PT409')
  expect(savedRole(target)).toBe('pending')
  expect(await changeRole(admin.token, target, 'editor', 'admin')).toBe('PT409')
  expect(savedRole(target)).toBe('pending')
})

test('이전 권한을 받지 않는 함수도 관리자만 쓰고 자기 관리자 권한은 내리지 못한다', async ({ page }) => {
  const target = addTarget('pending')
  const editor = await addAccount(page, 'editor')
  const admin = await addAccount(page, 'admin')
  for (const token of [null, editor.token]) {
    expect(await overwriteRole(token, target, 'admin')).toBe('42501')
  }
  expect(await overwriteRole(admin.token, admin, 'editor')).toBe('22023')
  expect([target, admin].map(savedRole)).toEqual(['pending', 'admin'])
  for (const role of ['editor', 'admin', 'reader', 'rejected', 'pending'] as const) {
    expect(await overwriteRole(admin.token, target, role)).toBe('ok')
    expect(savedRole(target)).toBe(role)
  }
})

test('저장한 시각을 함께 보내면 그 뒤 바뀌지 않은 계정만 되돌린다', async ({ page }) => {
  const admin = await addAccount(page, 'admin')
  const target = addTarget('admin')
  const demote = { p_user_id: target.id, p_from: 'admin', p_to: 'editor' }
  const promote = { p_user_id: target.id, p_from: 'editor', p_to: 'admin' }
  const first = await (await requestRpc('admin_change_member_role', admin.token, demote)).json()
  expect(await callRpc('admin_change_member_role', admin.token, { ...promote, p_saved_at: first })).toBe('ok')
  expect(savedRole(target)).toBe('admin')

  const second = await (await requestRpc('admin_change_member_role', admin.token, demote)).json()
  expect(await changeRole(admin.token, target, 'editor', 'pending')).toBe('ok')
  expect(await overwriteRole(admin.token, target, 'editor')).toBe('ok')
  expect(await callRpc('admin_change_member_role', admin.token, { ...promote, p_saved_at: second })).toBe('PT409')
  expect(savedRole(target)).toBe('editor')
})

const demoteByChange = (token: string, target: Account) => changeRole(token, target, 'admin', 'editor')
const demoteByOverwrite = (token: string, target: Account) => overwriteRole(token, target, 'editor')

for (const [name, demoteSecond, demoteFirst] of [
  ['둘 다 새 함수로', demoteByChange, demoteByChange],
  ['한 명은 새 함수, 한 명은 옛 함수로', demoteByChange, demoteByOverwrite],
  ['둘 다 옛 함수로', demoteByOverwrite, demoteByOverwrite],
] as const) {
  test(`두 관리자가 ${name} 서로를 동시에 내려도 한 명은 관리자로 남는다`, async ({ page }) => {
    const [first, second] = [await addAccount(page, 'admin'), await addAccount(page, 'admin')]
    const release = await holdSql(
      `select count(*) from (select from public.profiles where id in (:'first', :'second') for update) held;`,
      { first: first.id, second: second.id },
    )
    const saving = Promise.all([demoteSecond(first.token, second), demoteFirst(second.token, first)])
    await expect.poll(waitingForLock).toBe(2)
    await release()
    expect((await saving).sort()).toEqual(['42501', 'ok'])
    expect([first, second].map(savedRole).sort()).toEqual(['admin', 'editor'])
  })
}
