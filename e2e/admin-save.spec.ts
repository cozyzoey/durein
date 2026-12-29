import type { Page } from '@playwright/test'

import {
  errorToast,
  expect,
  logInAs,
  newEmail,
  readJson,
  runSql,
  SIZES,
  successToast,
  test,
  waitForReact,
} from './helpers.ts'

const SERVER_FUNCTIONS = '**/_serverFn/**'

function addPendingAccount() {
  const email = newEmail('waiting')
  runSql(
    `insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email', now(), now());`,
    { email },
  )
  expect(savedRole(email), '새 계정의 권한').toBe('pending')
  return email
}

function savedRole(email: string) {
  return runSql(`select role from public.profiles where id = (select id from auth.users where email = :'email');`, {
    email,
  })
}

async function openMember(page: Page, email: string) {
  await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members')
  const row = page.getByRole('listitem').filter({ hasText: email })
  const role = row.getByLabel('권한', { exact: true })
  const save = row.getByRole('button', { name: '바꾸기', exact: true })
  await waitForReact(role)
  return { role, save }
}

type Opinion = { status: string; tags: string[]; admin_note: string | null }

let opinions = 0

function addOpinion({ status = 'new', tags = [] as string[], note = '' } = {}) {
  const content = `지어낸 의견 ${Date.now()}-${opinions++}`
  runSql(
    `insert into public.feedback (content, status, tags, admin_note)
      select :'content', :'status', array(select json_array_elements_text(:'tags')), nullif(:'note', '');`,
    { content, status, tags: JSON.stringify(tags), note },
  )
  return content
}

function savedOpinion(content: string) {
  return readJson<Opinion>(`select status, tags, admin_note from public.feedback where content = :'content'`, {
    content,
  })[0]
}

function opinionForm(page: Page, content: string) {
  const row = page.getByRole('listitem').filter({ hasText: content })
  return {
    row,
    status: row.getByLabel('상태', { exact: true }),
    tags: row.getByLabel('태그', { exact: true }),
    note: row.getByPlaceholder('관리자 메모'),
    save: row.getByRole('button', { name: '저장', exact: true }),
  }
}

async function openOpinions(page: Page, search = '') {
  await logInAs(page, { role: 'admin' })
  await page.goto(`/settings/feedback${search}`)
  await waitForReact(page.getByLabel('상태', { exact: true }).first())
}

async function expectSaved(page: Page) {
  await expect(successToast(page)).toBeVisible()
  await expect(errorToast(page)).toHaveCount(0)
}

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    test('승인 대기 계정을 편집자로 바꾸면 칸과 DB가 편집자로 남는다', async ({ page }) => {
      const email = addPendingAccount()
      const { role, save } = await openMember(page, email)
      await role.selectOption('editor')
      await save.click()
      await expect(page.getByText('편집자로 바꿨어요')).toBeVisible()
      expect(savedRole(email)).toBe('editor')
      await expect(save).toBeDisabled()
      await expect(role).toHaveValue('editor')

      await page.reload()
      await expect(role).toHaveValue('editor')
      await expect(save).toBeDisabled()
    })

    test('의견을 반영 완료로 저장하고 메모만 더 저장해도 상태와 태그가 남는다', async ({ page }) => {
      const content = addOpinion({ tags: ['글자', '단추'] })
      await openOpinions(page)
      const form = opinionForm(page, content)
      await form.status.selectOption('done')
      await form.save.click()
      await expectSaved(page)
      expect(savedOpinion(content)).toEqual({ status: 'done', tags: ['글자', '단추'], admin_note: null })
      await expect(successToast(page)).toHaveCount(0)
      await expect(form.status).toHaveValue('done')
      await expect(form.tags).toHaveValue('글자, 단추')

      await form.note.fill('다음 주에 확인')
      await form.save.click()
      await expectSaved(page)
      expect(savedOpinion(content)).toEqual({ status: 'done', tags: ['글자', '단추'], admin_note: '다음 주에 확인' })
      await expect(form.status).toHaveValue('done')
      await expect(form.tags).toHaveValue('글자, 단추')
      await expect(form.note).toHaveValue('다음 주에 확인')
    })

    test('새 의견 목록에서 반영 완료로 저장하면 목록을 옮기고 다음 의견의 값은 그대로다', async ({ page }) => {
      const next = addOpinion({ tags: ['주보'], note: '다음 의견 메모' })
      const content = addOpinion({ tags: ['섬김표'], note: '먼저 온 메모' })
      await openOpinions(page, '?status=new')
      const form = opinionForm(page, content)
      await form.status.selectOption('done')
      await form.save.click()
      await expectSaved(page)
      await expect(form.row).toHaveCount(0)

      const nextForm = opinionForm(page, next)
      await expect(nextForm.status).toHaveValue('new')
      await expect(nextForm.tags).toHaveValue('주보')
      await expect(nextForm.note).toHaveValue('다음 의견 메모')

      await page.getByRole('link', { name: '반영 완료', exact: true }).click()
      await expect(form.row).toBeVisible()
      await expect(form.status).toHaveValue('done')
      await expect(nextForm.row).toHaveCount(0)
      expect(savedOpinion(content)).toEqual({ status: 'done', tags: ['섬김표'], admin_note: '먼저 온 메모' })
    })
  })
}

test('화면이 준비되기 전에는 의견과 권한을 저장할 수 없다', async ({ page }) => {
  await logInAs(page, { role: 'admin' })
  const content = addOpinion()
  const email = addPendingAccount()
  await page.route(/\.(js|tsx?)(\?|$)|\/@/, (route) => route.abort())
  await page.goto('/settings/feedback', { waitUntil: 'commit' })
  await expect(opinionForm(page, content).save).toBeDisabled()
  await expect(opinionForm(page, content).status).toBeDisabled()
  await expect(opinionForm(page, content).note).toBeDisabled()
  await expect(opinionForm(page, content).tags).toBeDisabled()
  await page.goto('/settings/members', { waitUntil: 'commit' })
  await expect(page.getByRole('listitem').filter({ hasText: email }).getByLabel('권한', { exact: true })).toBeDisabled()
})

test('그사이 지워진 계정의 권한을 바꾸면 오류 알림만 나온다', async ({ page }) => {
  const email = addPendingAccount()
  const { role, save } = await openMember(page, email)
  runSql(`delete from auth.users where email = :'email';`, { email })
  await role.selectOption('editor')
  await save.click()
  await expect(errorToast(page)).toContainText('지워진 계정')
  await expect(successToast(page)).toHaveCount(0)
})

test('권한은 저장됐는데 응답이 끊기면 저장에 실패했다고 하지 않는다', async ({ page }) => {
  const email = addPendingAccount()
  const { role, save } = await openMember(page, email)
  await page.route('**/*', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    await route.fetch()
    await route.abort()
  })
  await role.selectOption('editor')
  await save.click()
  await expect(errorToast(page)).toContainText('바뀌었는지 확인하지 못했어요')
  await expect(successToast(page)).toHaveCount(0)
  expect(savedRole(email)).toBe('editor')
})

test('태그가 너무 많으면 자르지 않고 알리고, 줄이면 저장된다', async ({ page }) => {
  const content = addOpinion()
  await openOpinions(page)
  const form = opinionForm(page, content)
  const tags = Array.from({ length: 11 }, (_, i) => `태그${i + 1}`)
  await form.tags.fill(tags.join(', '))
  await form.save.click()
  await expect(page.getByText('태그는 10개까지 저장할 수 있어요.')).toBeVisible()
  expect(savedOpinion(content).tags).toEqual([])
  await form.tags.fill(tags.slice(1).join(', '))
  await form.save.click()
  await expect(successToast(page)).toBeVisible()
  expect(savedOpinion(content).tags).toEqual(tags.slice(1))
})

test('나갔다가 뒤로 돌아왔을 때 새 의견이 와 있어도 칸마다 그 의견의 상태가 보인다', async ({ page }) => {
  const later = addOpinion()
  const first = addOpinion()
  await openOpinions(page)
  const form = opinionForm(page, first)
  await form.status.selectOption('done')
  await form.save.click()
  await expectSaved(page)
  await page.goto('/settings/members')
  const added = addOpinion()
  await page.goBack()
  await waitForReact(form.status)
  await expect(opinionForm(page, added).status).toHaveValue('new')
  await expect(form.status).toHaveValue('done')
  await expect(opinionForm(page, later).status).toHaveValue('new')
})

const FAILURES = [
  { reason: 'DB가 오류를 돌려주면', disconnect: false },
  { reason: '연결이 끊기면', disconnect: true },
]

async function breakSaving(page: Page, disconnect: boolean, constraint: string) {
  if (disconnect) {
    await page.route(SERVER_FUNCTIONS, (route) =>
      route.request().method() === 'POST' ? route.abort() : route.fallback(),
    )
  } else {
    runSql(constraint)
  }
}

for (const { reason, disconnect } of FAILURES) {
  test(`권한을 저장하다 ${reason} 오류 알림만 나오고 고른 값으로 다시 저장할 수 있다`, async ({ page }) => {
    const email = addPendingAccount()
    const { role, save } = await openMember(page, email)
    const id = runSql(`select id from auth.users where email = :'email';`, { email })
    await breakSaving(
      page,
      disconnect,
      `alter table public.profiles add constraint "e2e_${id}" check (id <> '${id}' or role = 'pending');`,
    )
    await role.selectOption('editor')
    await save.click()
    await expect(errorToast(page)).toBeVisible()
    await expect(successToast(page)).toHaveCount(0)
    expect(savedRole(email)).toBe('pending')
    await expect(save).toBeEnabled()
    await expect(role).toHaveValue('editor')
  })

  test(`의견을 저장하다 ${reason} 오류 알림만 나오고 적은 값으로 다시 저장할 수 있다`, async ({ page }) => {
    const content = addOpinion({ tags: ['글자'] })
    await openOpinions(page)
    const id = runSql(`select id from public.feedback where content = :'content';`, { content })
    await breakSaving(
      page,
      disconnect,
      `alter table public.feedback add constraint "e2e_${id}" check (id <> '${id}' or status = 'new');`,
    )
    const form = opinionForm(page, content)
    await form.status.selectOption('done')
    await form.note.fill('적어 둔 메모')
    await form.save.click()
    await expect(errorToast(page)).toBeVisible()
    await expect(successToast(page)).toHaveCount(0)
    expect(savedOpinion(content)).toEqual({ status: 'new', tags: ['글자'], admin_note: null })
    await expect(form.save).toBeEnabled()
    await expect(form.status).toHaveValue('done')
    await expect(form.tags).toHaveValue('글자')
    await expect(form.note).toHaveValue('적어 둔 메모')
  })
}
