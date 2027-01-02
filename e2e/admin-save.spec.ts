import type { Page } from '@playwright/test'

import {
  errorToast,
  expect,
  expectFocusAboveMenu,
  logInAs,
  newEmail,
  PHONE,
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

function savedFeatures(email: string) {
  return readJson<{ role: string }>(
    `select module || ':' || role as role from public.module_members
      where user_id = (select id from auth.users where email = :'email') order by 1`,
    { email },
  ).map(({ role }) => role)
}

function memberRow(page: Page, email: string) {
  const row = page.getByRole('main').getByRole('listitem').filter({ hasText: email })
  return {
    row,
    accept: row.getByRole('button', { name: `${email} 승인`, exact: true }),
    approved: row.getByRole('button', { name: `${email} 권한 주기`, exact: true }),
    role: (name: string) => row.getByRole('button', { name: `${email} ${name}`, exact: true }),
    promote: row.getByRole('button', { name: '관리자로 추가', exact: true }),
    cancel: row.getByRole('button', { name: '취소', exact: true }),
    status: row.getByRole('status'),
  }
}

async function openMembers(page: Page) {
  await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members?view=people')
}

async function openMember(page: Page, email: string) {
  await openMembers(page)
  const member = memberRow(page, email)
  await waitForReact(member.accept)
  await expect(member.accept).toBeEnabled()
  return member
}

async function undo(page: Page, message: string) {
  await page
    .locator('[data-sonner-toast]')
    .filter({ hasText: message })
    .getByRole('button', { name: '되돌리기', exact: true })
    .click()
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
    status: (name: string) => row.getByRole('radio', { name, exact: true }),
    tags: row.getByRole('textbox', { name: '태그', exact: true }),
    note: row.getByRole('textbox', { name: '메모', exact: true }),
    state: row.getByRole('status'),
    retry: row.getByRole('button', { name: '메모 다시 저장', exact: true }),
  }
}

async function openOpinions(page: Page, search = '') {
  await logInAs(page, { role: 'admin' })
  await page.goto(`/settings/feedback${search}`)
  await expect(page.getByRole('radio', { name: '반영 완료', exact: true }).first()).toBeEnabled()
}

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    test('승인 대기 계정 셋을 한 번씩 눌러 승인하면 저장되고 줄은 제자리에 남는다', async ({ page }) => {
      const emails = [addPendingAccount(), addPendingAccount(), addPendingAccount()]
      await openMember(page, emails[0])
      const rows = page.getByRole('region', { name: '승인 대기', exact: true }).getByRole('listitem')
      const before = await rows.allInnerTexts()
      const places = emails.map((email) => before.findIndex((text) => text.includes(email)))
      for (const email of emails) {
        const { row, accept, approved, status } = memberRow(page, email)
        const top = await row.evaluate((element) => element.getBoundingClientRect().top + scrollY)
        await accept.click()
        await expect(status).toHaveText('계정 저장됨')
        await expect(approved).toBeVisible()
        await expect(page.getByText(`${email} 계정을 승인했어요`)).toBeVisible()
        expect(savedRole(email)).toBe('reader')
        expect(await row.evaluate((element) => element.getBoundingClientRect().top + scrollY)).toBe(top)
      }
      const after = await rows.allInnerTexts()
      expect(emails.map((email) => after.findIndex((text) => text.includes(email)))).toEqual(places)

      await page.reload()
      await expect(rows.filter({ hasText: emails[0] })).toHaveCount(0)
      const accounts = page.getByRole('region', { name: '승인한 사람', exact: true }).getByRole('listitem')
      await expect(accounts.filter({ hasText: emails[0] })).toContainText('보기만')
    })

    test('승인한 줄에서 바로 역할을 주고, 준 역할까지 되돌린다', async ({ page }) => {
      const email = addPendingAccount()
      const { row, accept, approved, role, status } = await openMember(page, email)
      await accept.click()
      await approved.click()
      await role('섬김표 편집자').click()
      await expect(page.getByText(`${email} · 섬김표 편집자 추가했어요`)).toBeVisible()
      await expect(status).toHaveText('권한 저장됨')
      await expect(role('섬김표 편집자')).toHaveAttribute('aria-pressed', 'true')
      expect(savedFeatures(email)).toEqual(['serving:editor'])

      await row.getByRole('button', { name: `${email} 되돌리기`, exact: true }).click()
      await expect(accept).toBeEnabled()
      expect([savedRole(email), savedFeatures(email)]).toEqual(['pending', []])
      await undo(page, `${email} 계정을 승인 대기로 되돌렸어요. 뺀 권한: 섬김표 편집자`)
      await expect(role('섬김표 편집자')).toHaveAttribute('aria-pressed', 'true')
      expect([savedRole(email), savedFeatures(email)]).toEqual(['editor', ['serving:editor']])
    })

    test('관리자는 빠르게 두 번 눌러도 저장되지 않고 관리자로 추가를 눌러야 저장된다', async ({ page }) => {
      const email = addPendingAccount()
      const { accept, approved, role, promote, cancel, status } = await openMember(page, email)
      const admin = role('계정과 권한 관리자')
      await accept.click()
      await approved.click()
      await admin.click({ trial: true })
      const box = (await admin.boundingBox())!
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
      await expect(promote).toBeVisible()
      expect(savedRole(email)).toBe('reader')
      await cancel.click()
      await expect(admin).toBeFocused()

      await admin.click()
      await expect(cancel).toBeFocused()
      expect(savedRole(email)).toBe('reader')
      await promote.click()
      await expect(page.getByText(`${email} · 계정과 권한 관리자 추가했어요`)).toBeVisible()
      await expect(status).toHaveText('권한 저장됨')
      await expect(admin).toHaveAttribute('aria-pressed', 'true')
      expect(savedRole(email)).toBe('admin')
      await undo(page, `${email} · 계정과 권한 관리자 추가했어요`)
      await expect(admin).toHaveAttribute('aria-pressed', 'false')
      expect(savedRole(email)).toBe('reader')
    })

    test('계정이 많으면 이메일로 찾고, 저장해도 찾는 말과 줄이 남는다', async ({ page }) => {
      const email = addPendingAccount()
      for (let i = 0; i < 11; i++) addPendingAccount()
      const { row, accept, status } = await openMember(page, email)
      const search = page.getByRole('searchbox', { name: '이름, 이메일로 찾기' })
      await search.fill(` ${email.toUpperCase()} `)
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
      await accept.click()
      await expect(status).toHaveText('계정 저장됨')
      await expect(row).toBeVisible()
      await expect(search).toHaveValue(` ${email.toUpperCase()} `)
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
      await search.fill('없는 계정')
      await expect(page.getByText('찾는 계정이 없어요.')).toBeVisible()
    })

    test('이름을 명단에서 고르면 바로 저장되고 그 줄에 보인다', async ({ page }) => {
      const email = addPendingAccount()
      const { row, status } = await openMember(page, email)
      await row.getByRole('textbox', { name: `${email} 이름 찾기` }).fill('교인 1')
      await row
        .getByRole('button', { name: /^교인 1( |$)/ })
        .first()
        .click()
      await expect(status).toHaveText('이름 저장됨')
      const name = row.getByRole('button', { name: '교인 1 이름 바꾸기', exact: true })
      await expect(name).toBeVisible()

      await name.click()
      await row.getByRole('textbox', { name: `${email} 이름 찾기` }).fill('교인 2')
      await row.getByRole('button', { name: '이름 바꾸기 취소', exact: true }).click()
      await expect(name).toBeFocused()
    })

    test('의견 상태를 누르면 바로 저장되고 이어서 메모만 써도 상태와 태그가 남는다', async ({ page }) => {
      const content = addOpinion({ tags: ['글자', '단추'] })
      await openOpinions(page)
      const form = opinionForm(page, content)
      await form.status('반영 완료').click()
      await expect(form.state).toHaveText('상태 저장됨')
      expect(savedOpinion(content)).toEqual({ status: 'done', tags: ['글자', '단추'], admin_note: null })
      await expect(form.status('반영 완료')).toBeChecked()

      await form.note.fill('다음 주에 확인')
      await expect(form.state).toHaveText('메모 저장 전')
      await form.note.blur()
      await expect(form.state).toHaveText('메모 저장됨')
      await expect(errorToast(page)).toHaveCount(0)
      const saved = { status: 'done', tags: ['글자', '단추'], admin_note: '다음 주에 확인' }
      expect(savedOpinion(content)).toEqual(saved)

      await page.reload()
      await expect(form.status('반영 완료')).toBeChecked()
      await expect(form.tags).toHaveValue('글자, 단추')
      await expect(form.note).toHaveValue('다음 주에 확인')
    })

    test('의견 상태를 잘못 눌러도 줄이 제자리에 남고 되돌리기 한 번으로 이전 상태가 된다', async ({ page }) => {
      const next = addOpinion({ tags: ['주보'], note: '다음 의견 메모' })
      const content = addOpinion({ tags: ['섬김표'], note: '먼저 온 메모' })
      await openOpinions(page, '?status=new')
      const form = opinionForm(page, content)
      await form.status('반영 완료').click()
      await expect(form.state).toHaveText('상태 저장됨')
      expect(savedOpinion(content).status).toBe('done')
      await expect(form.row).toBeVisible()
      await undo(page, '상태를 바꿨어요: 반영 완료')
      await expect(form.status('새 의견')).toBeChecked()
      await expect.poll(() => savedOpinion(content).status).toBe('new')

      await form.status('반영 완료').click()
      await expect.poll(() => savedOpinion(content).status).toBe('done')
      const nextForm = opinionForm(page, next)
      await expect(nextForm.status('새 의견')).toBeChecked()
      await expect(nextForm.tags).toHaveValue('주보')
      await expect(nextForm.note).toHaveValue('다음 의견 메모')

      await page.getByRole('link', { name: /^반영 완료/ }).click()
      await expect(form.status('반영 완료')).toBeChecked()
      await expect(nextForm.row).toHaveCount(0)
      await page.getByRole('link', { name: /^새 의견/ }).click()
      await expect(nextForm.row).toBeVisible()
      await expect(form.row).toHaveCount(0)
      expect(savedOpinion(content)).toEqual({ status: 'done', tags: ['섬김표'], admin_note: '먼저 온 메모' })
    })

    test('메모를 쓰다가 다른 화면으로 가도 메모가 저장된다', async ({ page }) => {
      const content = addOpinion()
      await openOpinions(page)
      await opinionForm(page, content).note.fill('쓰다가 이동')
      await page.getByRole('link', { name: '섬김표', exact: true }).click()
      await expect(page).toHaveURL(/roster/)
      await expect.poll(() => savedOpinion(content).admin_note).toBe('쓰다가 이동')
    })
  })
}

test('화면이 준비되기 전에는 의견과 권한을 저장할 수 없다', async ({ page }) => {
  await logInAs(page, { role: 'admin' })
  const content = addOpinion()
  const email = addPendingAccount()
  await page.route(/\.(js|tsx?)(\?|$)|\/@/, (route) => route.abort())
  await page.goto('/settings/feedback', { waitUntil: 'commit' })
  await expect(opinionForm(page, content).status('반영 완료')).toBeDisabled()
  await expect(opinionForm(page, content).note).toBeDisabled()
  await expect(opinionForm(page, content).tags).toBeDisabled()
  await page.goto('/settings/members?view=people', { waitUntil: 'commit' })
  await expect(memberRow(page, email).accept).toBeDisabled()
})

test('그사이 지워진 계정의 권한을 바꾸면 오류 알림만 나온다', async ({ page }) => {
  const email = addPendingAccount()
  const { accept } = await openMember(page, email)
  runSql(`delete from auth.users where email = :'email';`, { email })
  await accept.click()
  await expect(errorToast(page)).toContainText('지워진 계정')
  await expect(successToast(page)).toHaveCount(0)
})

test('권한은 저장됐는데 응답이 끊기면 저장에 실패했다고 하지 않는다', async ({ page }) => {
  const email = addPendingAccount()
  const { accept, status } = await openMember(page, email)
  await page.route('**/*', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    await route.fetch()
    await route.abort()
  })
  await accept.click()
  await expect(errorToast(page)).toContainText('바뀌었는지 확인하지 못했어요')
  await expect(status).toHaveText('계정 확인 필요')
  await expect(successToast(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: '되돌리기', exact: true })).toHaveCount(0)
  expect(savedRole(email)).toBe('reader')
})

test('그사이 다른 관리자가 권한을 바꿨으면 되돌리기가 덮어쓰지 않는다', async ({ page }) => {
  const email = addPendingAccount()
  const { accept, approved, status } = await openMember(page, email)
  await accept.click()
  await expect(status).toHaveText('계정 저장됨')
  runSql(
    `update public.profiles set role = 'admin', updated_at = now() where id = (select id from auth.users where email = :'email');`,
    {
      email,
    },
  )
  await undo(page, `${email} 계정을 승인했어요`)
  await expect(errorToast(page)).toContainText('그사이 계정이 바뀌어 되돌리지 않았어요')
  await expect(approved).toBeVisible()
  expect(savedRole(email)).toBe('admin')
})

test('그사이 다른 관리자가 역할을 다시 줬다 뺐으면 오래된 되돌리기로 관리자 역할이 살아나지 않는다', async ({
  page,
}) => {
  const email = addPendingAccount()
  const setRole = (role: string) =>
    runSql(
      `update public.profiles set role = :'role', updated_at = now()
        where id = (select id from auth.users where email = :'email');`,
      { email, role },
    )
  setRole('admin')
  await openMembers(page)
  const { row, role } = memberRow(page, email)
  const more = row.getByRole('button', { expanded: false })
  await waitForReact(more)
  await more.click()
  const admin = role('계정과 권한 관리자')
  const remove = async () => {
    await admin.click()
    await expect(admin).toHaveAttribute('aria-pressed', 'false')
    await expect(admin).toBeEnabled()
  }
  await remove()
  for (const next of ['admin', 'editor', 'reader']) setRole(next)
  await undo(page, `${email} · 계정과 권한 관리자 뺐어요`)
  await expect(errorToast(page)).toContainText('그사이 계정이 바뀌어 되돌리지 않았어요')
  expect(savedFeatures(email)).not.toContain('accounts:admin')
})

test('두 관리자가 같은 사람의 관리자 역할을 동시에 빼면 한 명에게만 뺐다고 하고, 다른 한 명은 되돌릴 수 없다', async ({
  page,
  browser,
}) => {
  const email = addPendingAccount()
  runSql(
    `update public.profiles set role = 'admin', updated_at = now()
      where id = (select id from auth.users where email = :'email');`,
    { email },
  )
  const other = await browser.newContext()
  const pages = [page, await other.newPage()]
  const buttons = await Promise.all(
    pages.map(async (each) => {
      await openMembers(each)
      const { row, role } = memberRow(each, email)
      const more = row.getByRole('button', { expanded: false })
      await waitForReact(more)
      await more.click()
      await expect(role('계정과 권한 관리자')).toBeEnabled()
      return role('계정과 권한 관리자')
    }),
  )
  await Promise.all(buttons.map((button) => button.click()))
  const done = `${email} · 계정과 권한 관리자 뺐어요`
  const toasts = await Promise.all(
    pages.map(async (each) => {
      const toast = each.locator('[data-sonner-toast]').filter({ hasText: /뺐어요|그사이 계정이 바뀌어/ })
      await expect(toast).toHaveCount(1)
      return toast.innerText()
    }),
  )
  expect(toasts.filter((text) => text.includes(done))).toHaveLength(1)
  expect(toasts.filter((text) => text.includes('저장하지 않았어요'))).toHaveLength(1)
  expect(savedFeatures(email)).not.toContain('accounts:admin')
  await other.close()
})

test('같은 사람의 권한을 이어서 바꾸면 마지막 것만 되돌릴 수 있고, 되돌리기가 실패하지 않는다', async ({ page }) => {
  const email = addPendingAccount()
  const { accept, approved, role } = await openMember(page, email)
  await accept.click()
  await approved.click()
  for (const name of ['섬김표 편집자', '봉사표 편집자']) {
    await role(name).click()
    await expect(role(name)).toHaveAttribute('aria-pressed', 'true')
    await expect(role(name)).toBeEnabled()
  }
  const undoButton = page.locator('[data-sonner-toast]').getByRole('button', { name: '되돌리기', exact: true })
  await expect(undoButton).toHaveCount(1)
  await undoButton.click()
  await expect(role('봉사표 편집자')).toHaveAttribute('aria-pressed', 'false')
  expect(savedFeatures(email)).toEqual(['serving:editor'])
})

test('승인한 뒤 이름을 저장하면 권한 되돌리기가 사라지고, 저장에 실패하면 남아서 쓸 수 있다', async ({ page }) => {
  const email = addPendingAccount()
  const { row, accept, status } = await openMember(page, email)
  await accept.click()
  const undoButton = page.getByRole('button', { name: '되돌리기', exact: true })
  await expect(undoButton).toBeVisible()
  await breakSaving(page, true, '')
  await row.getByRole('textbox', { name: `${email} 이름 찾기` }).fill('교인 1')
  const person = row.getByRole('button', { name: /^교인 1( |$)/ }).first()
  await person.click()
  await expect(status).toHaveText('이름 확인 필요')
  await page.unroute(SERVER_FUNCTIONS)
  await undo(page, `${email} 계정을 승인했어요`)
  await expect(accept).toBeEnabled()
  expect(savedRole(email)).toBe('pending')

  await accept.click()
  await expect(status).toHaveText('계정 저장됨')
  await expect(undoButton).toBeVisible()
  await row.getByRole('textbox', { name: `${email} 이름 찾기` }).fill('교인 1')
  await person.click()
  await expect(status).toHaveText('이름 저장됨')
  await expect(undoButton).toHaveCount(0)
  expect(savedRole(email)).toBe('reader')
  await row.getByRole('button', { name: /되돌리기$/ }).click()
  await expect(row.getByRole('button', { name: /거절$/ })).toBeEnabled()
  await expect.poll(() => savedRole(email)).toBe('pending')
})

test('오래된 화면에서 권한을 바꾸면 저장하지 않고 지금 권한을 보여 준다', async ({ page }) => {
  const email = addPendingAccount()
  const { accept, approved, status } = await openMember(page, email)
  runSql(`update public.profiles set role = 'admin' where id = (select id from auth.users where email = :'email');`, {
    email,
  })
  await accept.click()
  await expect(errorToast(page)).toContainText('그사이 계정이 바뀌어 저장하지 않았어요')
  await expect(status).toHaveText('계정 저장 안 됨')
  await expect(approved).toBeVisible()
  await expect(page.getByRole('button', { name: '되돌리기', exact: true })).toHaveCount(0)
  expect(savedRole(email)).toBe('admin')
})

test('관리자로 추가할지 묻는 동안 계정이 바뀌면 묻기를 멈추고 지금 상태를 보여 준다', async ({ page }) => {
  const other = addPendingAccount()
  const email = addPendingAccount()
  runSql(`update public.profiles set role = 'editor' where id = (select id from auth.users where email = :'email');`, {
    email,
  })
  await openMember(page, other)
  const { row, role, promote } = memberRow(page, email)
  await row.getByRole('button', { expanded: false }).click()
  await role('계정과 권한 관리자').click()
  await expect(promote).toBeVisible()
  runSql(
    `update public.profiles set role = 'pending', updated_at = now()
      where id = (select id from auth.users where email = :'email');`,
    { email },
  )
  await memberRow(page, other).accept.click()
  await expect(memberRow(page, other).status).toHaveText('계정 저장됨')
  await expect(promote).toHaveCount(0)
  await expect(role('계정과 권한 관리자')).toBeDisabled()
  await expect(memberRow(page, email).accept).toBeVisible()
  expect(savedRole(email)).toBe('pending')
})

test('이름이 명단과 이어지지 않은 계정에만 연결되지 않았다고 알린다', async ({ page }) => {
  const email = addPendingAccount()
  const { row, status } = await openMember(page, email)
  const notice = row.getByText('교인 명단과 연결되지 않았어요')
  await expect(notice).toHaveCount(0)
  runSql(
    `update public.profiles set display_name = '직접 적은 이름' where id = (select id from auth.users where email = :'email');`,
    {
      email,
    },
  )
  await page.reload()
  await expect(notice).toBeVisible()
  const rename = row.getByRole('button', { name: '직접 적은 이름 이름 바꾸기', exact: true })
  await waitForReact(rename)
  await rename.click()
  await row.getByRole('textbox', { name: `${email} 이름 찾기` }).fill('교인 1')
  await row
    .getByRole('button', { name: /^교인 1( |$)/ })
    .first()
    .click()
  await expect(status).toHaveText('이름 저장됨')
  await expect(notice).toHaveCount(0)
})

test('이름이 같은 계정의 권한 알림은 이메일로 구별된다', async ({ page }) => {
  const emails = [addPendingAccount(), addPendingAccount()]
  for (const email of emails) {
    runSql(
      `update public.profiles set display_name = '같은이름' where id = (select id from auth.users where email = :'email');`,
      {
        email,
      },
    )
  }
  await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members?view=people')
  for (const email of emails) {
    const accept = memberRow(page, email).row.getByRole('button', { name: `같은이름 (${email}) 승인` })
    await waitForReact(accept)
    await accept.click()
    await expect(page.getByText(`같은이름 (${email}) 계정을 승인했어요`)).toBeVisible()
  }
})

test('이름을 저장하다 연결이 끊기면 화면이 남고 그 줄에서 알린다', async ({ page }) => {
  const email = addPendingAccount()
  const { row, status } = await openMember(page, email)
  await breakSaving(page, true, '')
  const search = row.getByRole('textbox', { name: `${email} 이름 찾기` })
  await search.fill('교인 1')
  await row
    .getByRole('button', { name: /^교인 1( |$)/ })
    .first()
    .click()
  await expect(errorToast(page)).toContainText('이름이 저장됐는지 확인하지 못했어요')
  await expect(status).toHaveText('이름 확인 필요')
  await expect(search).toHaveValue('교인 1')
})

test('키보드로 승인하면 초점이 그 줄에 남아 다음 계정을 이어서 승인할 수 있다', async ({ page }) => {
  const second = addPendingAccount()
  const first = addPendingAccount()
  const { accept, approved } = await openMember(page, first)
  await accept.focus()
  await page.keyboard.press('Enter')
  await expect(approved).toBeFocused()
  for (let stop = 0; stop < 3; stop++) await page.keyboard.press('Tab')
  await expect(memberRow(page, second).accept).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(memberRow(page, second).approved).toBeFocused()
  expect([first, second].map(savedRole)).toEqual(['reader', 'reader'])
})

test('태그가 너무 많으면 자르지 않고 알리고, 줄이면 저장된다', async ({ page }) => {
  const content = addOpinion()
  await openOpinions(page)
  const form = opinionForm(page, content)
  const tags = Array.from({ length: 11 }, (_, i) => `태그${i + 1}`)
  await form.tags.fill(tags.join(', '))
  await form.tags.press('Enter')
  await expect(page.getByText('태그는 10개까지 저장할 수 있어요.')).toBeVisible()
  expect(savedOpinion(content).tags).toEqual([])
  await expect(form.tags).toHaveValue(tags.join(', '))
  await form.tags.fill(tags.slice(1).join(', '))
  await form.tags.press('Enter')
  await expect(form.state).toHaveText('태그 저장됨')
  expect(savedOpinion(content).tags).toEqual(tags.slice(1))
})

test('나갔다가 뒤로 돌아왔을 때 새 의견이 와 있어도 칸마다 그 의견의 상태가 보인다', async ({ page }) => {
  const later = addOpinion()
  const first = addOpinion()
  await openOpinions(page)
  const form = opinionForm(page, first)
  await form.status('반영 완료').click()
  await expect(form.state).toHaveText('상태 저장됨')
  await page.goto('/settings/members?view=people')
  const added = addOpinion()
  await page.goBack()
  await expect(opinionForm(page, added).status('새 의견')).toBeChecked()
  await expect(form.status('반영 완료')).toBeChecked()
  await expect(opinionForm(page, later).status('새 의견')).toBeChecked()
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
  test(`권한을 저장하다 ${reason} 오류 알림만 나오고 실제 권한이 보이며 다시 저장할 수 있다`, async ({ page }) => {
    const email = addPendingAccount()
    const { accept, status } = await openMember(page, email)
    const id = runSql(`select id from auth.users where email = :'email';`, { email })
    await breakSaving(
      page,
      disconnect,
      `alter table public.profiles add constraint "e2e_${id}" check (id <> '${id}' or role = 'pending');`,
    )
    await accept.click()
    await expect(errorToast(page)).toBeVisible()
    await expect(successToast(page)).toHaveCount(0)
    expect(savedRole(email)).toBe('pending')
    await expect(status).toHaveText(disconnect ? '계정 확인 필요' : '계정 저장 안 됨')
    await expect(accept).toBeEnabled()
  })

  test(`의견을 저장하다 ${reason} 오류 알림만 나오고 실제 상태가 보이며 적은 메모로 다시 저장할 수 있다`, async ({
    page,
  }) => {
    const content = addOpinion({ tags: ['글자'] })
    await openOpinions(page)
    const id = runSql(`select id from public.feedback where content = :'content';`, { content })
    await breakSaving(
      page,
      disconnect,
      `alter table public.feedback add constraint "e2e_${id}" check (id <> '${id}' or (status = 'new' and admin_note is null));`,
    )
    const form = opinionForm(page, content)
    await form.status('반영 완료').click()
    await expect(errorToast(page)).toBeVisible()
    await expect(form.status('새 의견')).toBeChecked()
    await form.note.fill('적어 둔 메모')
    await form.note.blur()
    await expect(form.state).toHaveText(disconnect ? '메모 확인 필요' : '메모 저장 안 됨')
    await expect(successToast(page)).toHaveCount(0)
    expect(savedOpinion(content)).toEqual({ status: 'new', tags: ['글자'], admin_note: null })
    await expect(form.tags).toHaveValue('글자')
    await expect(form.note).toHaveValue('적어 둔 메모')
    await expect(form.retry).toBeEnabled()
  })
}

test('그사이 다른 사람이 바꾼 메모는 화면을 떠나도 덮어쓰지 않고, 지금 값을 보고 다시 저장할 수 있다', async ({
  page,
}) => {
  const content = addOpinion({ note: '처음 메모' })
  await openOpinions(page)
  const form = opinionForm(page, content)
  runSql(`update public.feedback set admin_note = '다른 사람 메모' where content = :'content';`, { content })
  await form.note.fill('내 메모')
  await form.note.blur()
  await expect(form.row.getByText('지금 저장된 메모: 다른 사람 메모')).toBeVisible()
  const questions: string[] = []
  page.once('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.dismiss()
  })
  await page.getByRole('link', { name: '섬김표', exact: true }).click()
  await expect.poll(() => questions.length).toBe(1)
  await expect(form.note).toHaveValue('내 메모')
  expect(savedOpinion(content).admin_note).toBe('다른 사람 메모')

  await form.retry.click()
  await expect(form.state).toHaveText('메모 저장됨')
  expect(savedOpinion(content).admin_note).toBe('내 메모')

  runSql(`update public.feedback set admin_note = '또 바뀐 메모' where content = :'content';`, { content })
  await form.note.fill('버릴 메모')
  await form.note.blur()
  await expect(form.retry).toBeVisible()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('link', { name: '섬김표', exact: true }).click()
  await expect(page).toHaveURL(/roster/)
  expect(savedOpinion(content).admin_note).toBe('또 바뀐 메모')
})

test('두 사람이 같은 메모를 동시에 저장하면 한 사람만 저장되고 다른 사람은 알게 된다', async ({ page, context }) => {
  const content = addOpinion()
  await openOpinions(page)
  const other = await context.newPage()
  await openOpinions(other)
  const forms = [opinionForm(page, content), opinionForm(other, content)]
  await forms[0].note.fill('첫째 메모')
  await forms[1].note.fill('둘째 메모')
  await Promise.all(forms.map((form) => form.note.blur()))
  await expect(forms[0].state).toHaveText(/메모 저장(됨| 안 됨)/)
  await expect(forms[1].state).toHaveText(/메모 저장(됨| 안 됨)/)
  const states = await Promise.all(forms.map((form) => form.state.innerText()))
  expect(states.map((state) => state.trim()).sort()).toEqual(['메모 저장 안 됨', '메모 저장됨'])
  const winner = states[0].includes('안 됨') ? '둘째 메모' : '첫째 메모'
  expect(savedOpinion(content).admin_note).toBe(winner)
})

test('처리한 의견이 200개를 넘어도 오래된 보류 의견을 찾을 수 있다', async ({ page }) => {
  const old = addOpinion({ status: 'hold' })
  runSql(`update public.feedback set created_at = '2001-01-01' where content = :'old';`, { old })
  const many = `많은 의견 ${Date.now()}`
  runSql(
    `insert into public.feedback (content, status) select :'many' || ' ' || n, 'done' from generate_series(1, 205) n;`,
    { many },
  )
  try {
    await openOpinions(page, '?status=hold')
    const { row } = opinionForm(page, old)
    const more = page.getByRole('button', { name: /^이전 의견 더 보기/ })
    while (await more.isVisible()) await more.click()
    await expect(row).toBeVisible()
    await page.getByRole('navigation', { name: '상태로 골라 보기' }).getByRole('link', { name: /^전체/ }).click()
    await expect(row).toHaveCount(0)
    await expect(more).toBeVisible()
    while (await more.isVisible()) await more.click()
    await expect(row).toBeVisible()
  } finally {
    runSql(`delete from public.feedback where content like :'many' || ' %';`, { many })
  }
})

test('휴대폰에서 의견 상태를 같은 자리에서 두 번 눌러도 되돌아가지 않고, 되돌리기는 눌린다', async ({ page }) => {
  for (let count = 0; count < 6; count++) addOpinion()
  const content = addOpinion()
  runSql(`update public.feedback set created_at = now() - interval '1 second' where content = :'content';`, { content })
  await page.setViewportSize(PHONE.viewport)
  await openOpinions(page)
  const { state, status } = opinionForm(page, content)
  const done = status('반영 완료')
  await done.evaluate((element) => {
    let area = element.parentElement!
    while (getComputedStyle(area).overflowY !== 'auto') area = area.parentElement!
    area.scrollTop += element.getBoundingClientRect().top - 697
  })
  const box = (await done.boundingBox())!
  const spot = { x: box.x + box.width - 10, y: box.y + box.height / 2 }
  await page.evaluate(({ x, y }) => {
    addEventListener(
      'click',
      ({ timeStamp }) => {
        const again = () => {
          const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-action]')
          if (!target) return requestAnimationFrame(again)
          const options = { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }
          const second = new MouseEvent('click', options)
          Object.defineProperty(second, 'timeStamp', { value: timeStamp + 300 })
          target.dispatchEvent(second)
          document.body.dataset.secondTap = 'done'
        }
        requestAnimationFrame(again)
      },
      { once: true },
    )
  }, spot)
  await page.mouse.click(spot.x, spot.y)
  await expect(page.locator('body')).toHaveAttribute('data-second-tap', 'done')
  await expect(state).toHaveText('상태 저장됨')
  await expect(done).toBeChecked()
  expect(savedOpinion(content).status).toBe('done')
  await page.waitForTimeout(500)
  await undo(page, '상태를 바꿨어요')
  await expect(status('새 의견')).toBeChecked()
  expect(savedOpinion(content).status).toBe('new')
})

for (const { name: size, use } of SIZES) {
  test.describe(`받은 의견 ${size}`, () => {
    test.use(use)

    test('목록 안에서 끝까지 스크롤되고, 다른 상태를 고르면 처음부터 보인다', async ({ page }) => {
      for (let count = 0; count < 12; count++) addOpinion({ status: count % 2 ? 'hold' : 'new' })
      await openOpinions(page)
      const filters = page.getByRole('navigation', { name: '상태로 골라 보기' })
      const more = page.getByRole('button', { name: /^이전 의견 더 보기/ })
      while (await more.isVisible()) await more.click()
      await page.getByRole('main').getByRole('listitem').last().getByLabel('메모').click()
      expect(await page.evaluate(() => scrollY)).toBe(0)
      await expect(page.getByRole('heading', { name: '받은 의견', exact: true })).toBeInViewport({ ratio: 1 })
      await filters.getByRole('link', { name: /^보류/ }).click()
      await expect(page).toHaveURL('/settings/feedback?status=hold')
      await expect(page.getByRole('heading', { name: /^보류 \d+개$/ })).toBeInViewport({ ratio: 1 })
      await expect(filters).toBeInViewport({ ratio: 1 })
    })
  })
}

test('390px 받은 의견에서 탭 키로 옮겨 간 칸을 하단 메뉴가 가리지 않는다', async ({ page }) => {
  for (let count = 0; count < 5; count++) addOpinion()
  await page.setViewportSize(PHONE.viewport)
  await openOpinions(page)
  await expectFocusAboveMenu(page, 40)
})

test('메모를 쓰는 동안 목록이 새로 읽혀도 다른 사람이 바꾼 메모를 덮어쓰지 않는다', async ({ page }) => {
  const other = addOpinion()
  const content = addOpinion({ note: '처음 메모' })
  await openOpinions(page)
  const form = opinionForm(page, content)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(SERVER_FUNCTIONS, async (route) => {
    if (route.request().method() === 'POST') await held
    await route.fallback()
  })
  await opinionForm(page, other).status('검토 중').click()
  await form.note.fill('내 메모')
  runSql(`update public.feedback set admin_note = '다른 사람 메모' where content = :'content';`, { content })
  release()
  await expect(opinionForm(page, other).state).toHaveText('상태 저장됨')
  await form.note.blur()
  await expect(form.row.getByText('지금 저장된 메모: 다른 사람 메모')).toBeVisible()
  await expect(form.note).toHaveValue('내 메모')
  expect(savedOpinion(content).admin_note).toBe('다른 사람 메모')
  await form.retry.click()
  await expect(form.state).toHaveText('메모 저장됨')
  expect(savedOpinion(content).admin_note).toBe('내 메모')
})
