import type { Page } from '@playwright/test'

import {
  expect,
  holdSql,
  logIn,
  newEmail,
  readAccessToken,
  runSql,
  SUPABASE_URL,
  test,
  waitingForLock,
} from './helpers.ts'

type Role = 'pending' | 'editor' | 'admin'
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

async function changeRole(token: string | null, { id }: Pick<Account, 'id'>, from: Role, to: Role) {
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_change_member_role`, {
    method: 'POST',
    headers: {
      apikey: key,
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ p_user_id: id, p_from: from, p_to: to }),
  })
  return response.ok ? 'ok' : ((await response.json()) as { code: string }).code
}

test('관리자만 권한을 바꾸고 자기 관리자 권한은 내리지 못한다', async ({ page }) => {
  const target = addTarget('pending')
  const editor = await addAccount(page, 'editor')
  const waiting = await addAccount(page, 'pending')
  const admin = await addAccount(page, 'admin')
  for (const token of [null, waiting.token, editor.token]) {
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

test('두 관리자가 서로를 동시에 내려도 한 명은 관리자로 남는다', async ({ page }) => {
  const admins = [await addAccount(page, 'admin'), await addAccount(page, 'admin')]
  const release = await holdSql(
    `select 'held' from pg_advisory_xact_lock(hashtextextended('public.admin_change_member_role', 0));`,
  )
  const saving = Promise.all([
    changeRole(admins[0].token, admins[1], 'admin', 'editor'),
    changeRole(admins[1].token, admins[0], 'admin', 'editor'),
  ])
  await expect.poll(waitingForLock).toBe(2)
  await release()
  expect((await saving).sort()).toEqual(['42501', 'ok'])
  expect(admins.map(savedRole).sort()).toEqual(['admin', 'editor'])
})
