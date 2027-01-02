import type { Page, Request } from '@playwright/test'

import {
  addWeeks,
  errorToast,
  expect,
  expectEasyToTap,
  logIn,
  logInAs,
  newEmail,
  PHONE,
  readJson,
  resetBoards,
  runSql,
  SIZES,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const DATE = week(14)
const DRAFT_PERSON = '공개 전 시험 담당'

function setRoles(email: string, roles: string[]) {
  runSql(
    `create temporary table target as select id from auth.users where email = :'email';
    update public.profiles set role = 'reader' where id in (select id from target);
    insert into public.module_members (user_id, module, role)
      select id, split_part(given, ':', 1), split_part(given, ':', 2)
      from target cross join jsonb_array_elements_text(:'roles') given;
    update public.profiles set role = public.legacy_role(public.feature_roles(id)) where id in (select id from target);`,
    { email, roles: JSON.stringify(roles) },
  )
}

function savedRoles(email: string) {
  return readJson<{ role: string }>(
    `select module || ':' || role as role from public.module_members
      where user_id = (select id from auth.users where email = :'email') order by 1`,
    { email },
  ).map(({ role }) => role)
}

const addedEmails: string[] = []

test.afterEach(() => {
  const emails = JSON.stringify(addedEmails.splice(0))
  runSql(`delete from auth.users where email in (select jsonb_array_elements_text(:'emails'));`, { emails })
})

function addApproved(name: string, roles: string[] = []) {
  const email = newEmail('holder')
  addedEmails.push(email)
  runSql(
    `insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email', now(), now());
    update public.profiles set display_name = :'name' where id = (select id from auth.users where email = :'email');`,
    { email, name },
  )
  setRoles(email, roles)
  return email
}

async function replay(page: Page, request: Request) {
  const headers = { ...(await request.allHeaders()) }
  for (const name of Object.keys(headers)) {
    if (name.startsWith(':') || ['cookie', 'content-length', 'host'].includes(name)) delete headers[name]
  }
  await page.request.fetch(request.url(), {
    method: request.method(),
    headers,
    data: request.postDataBuffer() ?? undefined,
    maxRedirects: 0,
  })
}

async function undo(page: Page, message: string) {
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: message })
  await toast.getByRole('button', { name: '되돌리기', exact: true }).click()
}

for (const { name: size, use } of SIZES) {
  test.describe(size, () => {
    test.use(use)

    test('기능별에서 사람을 넣고 빼고 되돌리면 사람별에도 똑같이 보인다', async ({ page }) => {
      const name = `기능시험${Date.now()}`
      const email = addApproved(name)
      const label = `${name} (${email})`
      await logInAs(page, { role: 'admin' })
      await page.goto('/settings/members')
      const holders = page.getByRole('list', { name: '봉사표 편집자', exact: true })
      const add = page.getByRole('button', { name: '봉사표 편집자 추가', exact: true })
      await waitForReact(add)
      await expectEasyToTap(add)
      await add.click()
      const picker = page.getByRole('group', { name: '봉사표 편집자 추가할 사람' })
      const search = picker.getByRole('searchbox')
      if (await search.isVisible()) await search.fill(name)
      await picker.getByRole('button', { name, exact: true }).click()
      await expect(holders.getByText(name)).toBeVisible()
      expect(savedRoles(email)).toEqual(['volunteer:editor'])
      await undo(page, `${label} · 봉사표 편집자 추가했어요`)
      await expect(holders.getByText(name)).toHaveCount(0)
      expect(savedRoles(email)).toEqual([])

      await picker.getByRole('button', { name, exact: true }).click()
      const remove = holders.getByRole('button', { name: `${label} 봉사표 편집자 빼기`, exact: true })
      await expectEasyToTap(remove)
      await expect(remove).toBeEnabled()
      await remove.click()
      await expect(holders.getByText(name)).toHaveCount(0)
      expect(savedRoles(email)).toEqual([])
      await undo(page, `${label} · 봉사표 편집자 뺐어요`)
      await expect(holders.getByText(name)).toBeVisible()

      await page.getByRole('tab', { name: '사람별' }).click()
      await expect(page).toHaveURL(/view=people/)
      const row = page.getByRole('main').getByRole('listitem').filter({ hasText: name })
      await expect(row).toContainText('봉사표 편집자')
      await row.getByRole('button', { expanded: false }).click()
      await row.getByRole('button', { name: `${label} 주보 편집자`, exact: true }).click()
      await expect(row).toContainText('봉사표 편집자, 주보 편집자')
      expect(savedRoles(email)).toEqual(['bulletin:editor', 'volunteer:editor'])
    })

    test('기능별에서 관리자를 추가할 때는 한 번 더 묻는다', async ({ page }) => {
      const name = `관리시험${Date.now()}`
      const email = addApproved(name)
      await logInAs(page, { role: 'admin' })
      await page.goto('/settings/members')
      const add = page.getByRole('button', { name: '계정과 권한 관리자 추가', exact: true })
      await waitForReact(add)
      await add.click()
      const picker = page.getByRole('group', { name: '계정과 권한 관리자 추가할 사람' })
      const search = picker.getByRole('searchbox')
      if (await search.isVisible()) await search.fill(name)
      const person = picker.getByRole('button', { name, exact: true })
      await person.dblclick()
      const confirm = picker.getByRole('button', { name: '관리자로 추가', exact: true })
      await expect(confirm).toBeVisible()
      expect(savedRoles(email)).toEqual([])
      await confirm.click()
      const holders = page.getByRole('list', { name: '계정과 권한 관리자', exact: true })
      await expect(holders.getByText(name)).toBeVisible()
      expect(savedRoles(email)).toEqual(['accounts:admin'])
    })

    test('새 메뉴의 역할을 두 탭에서 주고 뺀다', async ({ page }) => {
      const name = `메모시험${Date.now()}`
      const email = addApproved(name)
      const label = `${name} (${email})`
      await logInAs(page, { role: 'admin' })
      for (const [role, title] of [
        ['writer', '예제 메모 작성자'],
        ['manager', '예제 메모 관리자'],
      ]) {
        await page.goto('/settings/members')
        const add = page.getByRole('button', { name: `${title} 추가`, exact: true })
        await waitForReact(add)
        await add.click()
        const picker = page.getByRole('group', { name: `${title} 추가할 사람` })
        const search = picker.getByRole('searchbox')
        if (await search.isVisible()) await search.fill(name)
        await picker.getByRole('button', { name, exact: true }).click()
        const holders = page.getByRole('list', { name: title, exact: true })
        const remove = holders.getByRole('button', { name: `${label} ${title} 빼기`, exact: true })
        await expect(remove).toBeEnabled()
        expect(savedRoles(email)).toEqual([`sample:${role}`])
        await remove.click()
        await expect(remove).toHaveCount(0)
        expect(savedRoles(email)).toEqual([])

        await page.getByRole('tab', { name: '사람별' }).click()
        const row = page.getByRole('main').getByRole('listitem').filter({ hasText: name })
        await row.getByRole('button', { expanded: false }).click()
        const toggle = row.getByRole('button', { name: `${label} ${title}`, exact: true })
        for (const on of [true, false]) {
          await expect(toggle).toBeEnabled()
          await toggle.click()
          await expect(toggle).toHaveAttribute('aria-pressed', String(on))
          await expect(toggle).toBeEnabled()
          expect(savedRoles(email)).toEqual(on ? [`sample:${role}`] : [])
        }
      }
    })

    test('기능별에서 찾아서 추가해도 검색어가 남는다', async ({ page }) => {
      const group = `이어서${Date.now()}`
      const people = ['가', '나', ...Array.from({ length: 10 }, (_, i) => `다${i}`)].map((suffix) => group + suffix)
      for (const person of people) addApproved(person)
      await logInAs(page, { role: 'admin' })
      await page.goto('/settings/members')
      const add = page.getByRole('button', { name: '봉사표 편집자 추가', exact: true })
      await waitForReact(add)
      await add.click()
      const picker = page.getByRole('group', { name: '봉사표 편집자 추가할 사람' })
      const search = picker.getByRole('searchbox')
      await search.fill(group)
      const holders = page.getByRole('list', { name: '봉사표 편집자', exact: true })
      for (const person of people.slice(0, 2)) {
        await picker.getByRole('button', { name: person, exact: true }).click()
        await expect(holders.getByText(person)).toBeVisible()
        await expect(search).toHaveValue(group)
      }
      await search.fill(people[0])
      await expect(picker).toContainText('이미 추가한 사람이에요.')
    })

    for (const [role, edits, blocked] of [
      ['serving', ['섬김표 편집'], ['/roster/volunteer/edit', '/people', '/settings/members']],
      ['people', ['사람·팀'], ['/roster/serving/edit', '/roster/volunteer/edit', '/settings/members']],
    ] as const) {
      test(`${role} 편집자에게는 그 기능의 편집만 보이고 다른 기능은 주소로도 열리지 않는다`, async ({ page }) => {
        const email = newEmail(role)
        await logIn(page, email)
        setRoles(email, [`${role}:editor`])
        await page.goto('/more')
        const main = page.getByRole('main')
        for (const label of edits) await expect(main.getByRole('link', { name: label })).toBeVisible()
        for (const label of ['섬김표 편집', '봉사표 편집', '사람·팀', '주보 편집', '계정과 권한', '받은 의견']) {
          if (!(edits as readonly string[]).includes(label)) {
            await expect(main.getByRole('link', { name: label })).toHaveCount(0)
          }
        }
        for (const path of blocked) {
          const response = await page.request.get(path, { maxRedirects: 0 })
          expect(response.status(), path).toBe(307)
          expect(response.headers().location, path).toMatch(/\/(me|settings)$/)
        }
        for (const [board, label] of [
          ['serving', '섬김표'],
          ['volunteer', '봉사표'],
        ]) {
          await page.goto(`/roster/${board}`)
          await waitForReact(page.getByRole('table'))
          await page.waitForLoadState('networkidle')
          const edit = page.locator('main header').getByRole('button', { name: '편집', exact: true })
          await expect(edit, label).toHaveCount(board === role ? 1 : 0)
        }
      })
    }
  })
}

test.describe('휴대폰', () => {
  test.use(PHONE)

  test('글자를 두 배로 키워도 권한 단추와 관리자 추가 확인이 화면 밖으로 넘치지 않는다', async ({ page }) => {
    const name = `큰글씨${Date.now()}`
    const email = addApproved(name)
    const label = `${name} (${email})`
    await logInAs(page, { role: 'admin' })
    const noOverflow = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    for (const view of ['features', 'people']) {
      await page.goto(`/settings/members?view=${view}`)
      await page.addStyleTag({ content: 'html { font-size: 32px !important }' })
      if (view === 'people') {
        const row = page.getByRole('main').getByRole('listitem').filter({ hasText: name })
        const more = row.getByRole('button', { expanded: false })
        await waitForReact(more)
        await more.click()
        await row.getByRole('button', { name: `${label} 계정과 권한 관리자`, exact: true }).click()
      } else {
        const add = page.getByRole('button', { name: '계정과 권한 관리자 추가', exact: true })
        await waitForReact(add)
        await add.click()
        const picker = page.getByRole('group', { name: '계정과 권한 관리자 추가할 사람' })
        const search = picker.getByRole('searchbox')
        if (await search.isVisible()) await search.fill(name)
        await picker.getByRole('button', { name, exact: true }).click()
      }
      const confirm = page.getByRole('button', { name: '관리자로 추가', exact: true })
      await expect(confirm).toBeVisible()
      const box = (await confirm.boundingBox())!
      expect(box.x + box.width, view).toBeLessThanOrEqual(page.viewportSize()!.width)
      await noOverflow()
    }
  })
})

test('섬김표 편집자가 보낸 담당자와 규칙 요청은 봉사표 편집자로 다시 보내도 저장되지 않는다', async ({ page }) => {
  const label = `교차시험${Date.now()}`
  const count = () =>
    Number(runSql(`select count(*) from public.duty_role_candidates where label = :'label';`, { label }))
  const email = newEmail('cross')
  await logIn(page, email)
  setRoles(email, ['serving:editor'])
  try {
    await page.goto('/roster/serving/edit?panel=pools')
    const picker = page.getByRole('dialog').getByLabel('추가할 담당자')
    await waitForReact(picker)
    await picker.fill(label)
    await expect(page.getByRole('link', { name: '사람·팀에서 먼저 등록' })).toHaveCount(0)
    const [add] = await Promise.all([
      page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('/_serverFn/')),
      page
        .getByRole('dialog')
        .getByRole('button', { name: /문구로 넣기$/ })
        .click(),
    ])
    await expect.poll(count).toBe(1)
    runSql(`delete from public.duty_role_candidates where label = :'label';`, { label })
    runSql(`delete from public.module_members where user_id = (select id from auth.users where email = :'email');`, {
      email,
    })
    setRoles(email, ['volunteer:editor'])
    await replay(page, add)
    expect(count(), '봉사표 편집자').toBe(0)
    setRoles(email, ['serving:editor'])
    await replay(page, add)
    expect(count(), '섬김표 편집자').toBe(1)
  } finally {
    runSql(`delete from public.duty_role_candidates where label = :'label';`, { label })
  }
  for (const [boardId, status] of [
    ['serving', 400],
    ['volunteer', 403],
  ] as const) {
    const data = { boardId, messages: [{ role: 'assistant', text: '권한만 확인' }] }
    expect((await page.request.post('/api/rule-assist', { data })).status(), boardId).toBe(status)
  }
})

test('섬김표 편집자에게 봉사표의 공개 전 변경과 되돌리기가 보이지 않는다', async ({ page }) => {
  resetBoards()
  addWeeks([{ date: DATE, status: 'draft', person: DRAFT_PERSON }])
  const email = newEmail('history')
  await logIn(page, email)
  setRoles(email, ['serving:editor'])
  try {
    for (const [board, label, visible] of [
      ['serving', '섬김표', true],
      ['volunteer', '봉사표', false],
    ] as const) {
      await page.goto(board === 'serving' ? '/more' : `/roster/${board}`)
      const open = page.getByRole('button', { name: board === 'serving' ? `${label} 변경 이력` : '변경 이력' })
      await waitForReact(open)
      await open.click()
      const history = page.getByRole('dialog', { name: `${label} 변경 이력` })
      await expect(history.getByText('불러오는 중이에요.')).toHaveCount(0)
      expect((await history.getByText(DRAFT_PERSON).count()) > 0, label).toBe(visible)
      expect((await history.getByRole('button', { name: '되돌리기' }).count()) > 0, label).toBe(visible)
    }
  } finally {
    resetBoards()
  }
})

test('사람·팀 편집자는 맡은 역할을 보기만 하고, 담당자인 사람은 지우지 못한 이유를 본다', async ({ page }) => {
  const name = `담당시험${Date.now()}`
  runSql(
    `with person as (insert into public.people (name) values (:'name') returning id)
    insert into public.duty_role_candidates (role_id, person_id, position, valid_from)
      select (select id from public.duty_roles where board_id = 'serving' and scheduled order by sort limit 1), id, 999, '2026-01-01'
      from person;`,
    { name },
  )
  const email = newEmail('people')
  await logIn(page, email)
  setRoles(email, ['people:editor'])
  try {
    await page.goto(`/people?q=${name}`)
    const row = page.getByRole('row').filter({ has: page.getByRole('textbox', { name: `${name} 이름` }) })
    const remove = row.getByRole('button', { name: `${name} 삭제` })
    await waitForReact(remove)
    await expect(
      row
        .getByRole('list', { name: `${name} 맡은 역할` })
        .getByRole('listitem')
        .filter({ hasText: /./ }),
    ).toHaveCount(1)
    await expect(row.getByRole('button', { name: /역할 (빼기|더하기)$/ })).toHaveCount(0)
    await remove.click()
    await page.getByRole('button', { name: '삭제', exact: true }).click()
    await expect(errorToast(page)).toContainText('담당자로 들어 있어 지울 수 없어요')
    await expect(row).toBeVisible()
  } finally {
    runSql(`delete from public.people where name = :'name';`, { name })
  }
})
