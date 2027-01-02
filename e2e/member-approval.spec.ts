import type { Page } from '@playwright/test'

import {
  enterCode,
  errorToast,
  expect,
  expectEasyToTap,
  logIn,
  logInAs,
  newEmail,
  readAccessToken,
  readJson,
  readLinkedPerson,
  type Role,
  runSql,
  SIZES,
  SUPABASE_URL,
  test,
  waitForReact,
} from './helpers.ts'

type Saved = { role: Role; display_name: string; held: string | null }

const MAIL_INTERVAL_MS = 1_500
let people = 0

function addPerson() {
  const name = `승인시험${Date.now()}${people++}`
  runSql(`insert into public.people (name) values (:'name');`, { name })
  return name
}

function addWaiting(person = '') {
  const email = newEmail('approval')
  runSql(
    `insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email', now(), now());
    update public.profiles set display_name = :'person', person_id = (select id from public.people where name = :'person')
      where id = (select id from auth.users where email = :'email');`,
    { email, person },
  )
  return email
}

function saved(email: string) {
  return readJson<Saved>(
    `select f.role, f.display_name, h.name as held from public.profiles f
      join auth.users u on u.id = f.id left join public.people h on h.id = f.rejected_person_id where u.email = :'email'`,
    { email },
  )[0]
}

function setRole(email: string, role: Role) {
  runSql(
    `update public.profiles set role = :'role', updated_at = now()
      where id = (select id from auth.users where email = :'email');`,
    { email, role },
  )
}

function memberRow(page: Page, email: string) {
  const row = page.getByRole('main').getByRole('listitem').filter({ hasText: email })
  return {
    row,
    accept: row.getByRole('button', { name: /^(?!.*로 승인).* 승인$/ }),
    reject: row.getByRole('button', { name: /거절$/ }),
    confirmReject: row.getByRole('button', { name: '거절하기', exact: true }),
    rejected: row.getByText('거절됨', { exact: true }),
    role: (name: string) => row.getByRole('radio', { name, exact: true }),
  }
}

function section(page: Page, name: string) {
  return page.getByRole('region', { name, exact: true })
}

async function openMembers(page: Page, email: string) {
  await page.context().clearCookies()
  await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members')
  const member = memberRow(page, email)
  await waitForReact(member.row.getByRole('button').first())
  await expect(member.row.getByRole('button').first()).toBeEnabled()
  return member
}

async function undo(page: Page, message: string) {
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: message })
  await toast.getByRole('button', { name: '되돌리기', exact: true }).click()
}

async function request(token: string, method: string, path: string, body?: object) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      prefer: 'return=representation',
    },
    body: body && JSON.stringify(body),
  })
  return { status: response.status, body: (await response.json().catch(() => null)) as unknown }
}

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    test('승인 대기에서 한 번 눌러 교인으로 승인하거나 거절하고 되돌린다', async ({ page }) => {
      const email = addWaiting()
      const { accept, reject, rejected, role } = await openMembers(page, email)
      const title = section(page, '승인 대기').getByRole('heading')
      const before = Number((await title.innerText()).match(/승인 대기 (\d+)명/)![1])
      await expectEasyToTap(accept)
      await expectEasyToTap(reject)
      const [left, right] = [(await accept.boundingBox())!, (await reject.boundingBox())!]
      expect(right.x - left.x - left.width, '승인과 거절 사이').toBeGreaterThanOrEqual(16)

      await accept.click()
      await expect(role('교인')).toBeChecked()
      expect(saved(email).role).toBe('reader')
      await undo(page, `${email} 계정을 교인으로 바꿨어요`)
      await expect(accept).toBeEnabled()
      expect(saved(email).role).toBe('pending')

      await reject.click()
      await expect(rejected).toBeVisible()
      await expect(title).toContainText(`승인 대기 ${before - 1}명 · 거절함 1명`)
      expect(saved(email).role).toBe('rejected')
      await undo(page, `${email} 계정을 거절했어요`)
      await expect(reject).toBeEnabled()
      expect(saved(email).role).toBe('pending')
    })

    test('거절한 계정은 거절됨에 모이고 거기서 다시 승인한다', async ({ page }) => {
      const email = addWaiting()
      const { row, accept, reject, rejected, role } = await openMembers(page, email)
      await reject.click()
      await expect(rejected).toBeVisible()
      await page.reload()
      await expect(section(page, '승인 대기').getByRole('listitem').filter({ hasText: email })).toHaveCount(0)
      await expect(section(page, '거절됨').getByRole('listitem').filter({ hasText: email })).toHaveCount(1)
      await expect(row.getByRole('textbox')).toHaveCount(0)
      await waitForReact(accept)
      await accept.click()
      await expect(role('교인')).toBeChecked()
      expect(saved(email).role).toBe('reader')
    })

    test('승인과 거절을 빠르게 두 번 눌러도 다른 단추가 눌리지 않는다', async ({ page }) => {
      for (const [action, role] of [
        ['accept', 'reader'],
        ['reject', 'rejected'],
      ] as const) {
        const emails = [addWaiting(), addWaiting()]
        const member = await openMembers(page, emails[1])
        await member[action].click({ trial: true })
        const box = (await member[action].boundingBox())!
        const point = [box.x + box.width / 2, box.y + box.height / 2] as const
        await page.mouse.dblclick(...point)
        await expect(member.row.getByRole('status')).toHaveText('권한 저장됨')
        await page.mouse.click(...point)
        await page.waitForTimeout(700)
        expect(emails.map((email) => saved(email).role)).toEqual(['pending', role])
      }
    })

    test('이미 승인한 계정은 한 번 더 물은 뒤에 거절한다', async ({ page }) => {
      const email = addWaiting()
      setRole(email, 'editor')
      const { row, reject, confirmReject, rejected, role } = await openMembers(page, email)
      await reject.dblclick()
      await expect(confirmReject).toBeVisible()
      expect(saved(email).role).toBe('editor')
      await row.getByRole('button', { name: '취소', exact: true }).click()
      await expect(reject).toBeFocused()
      await reject.click()
      await expect(row.getByRole('button', { name: '취소', exact: true })).toBeFocused()
      await row.getByRole('button', { name: '취소', exact: true }).click()
      await expect(reject).toBeFocused()
      await reject.click()
      await confirmReject.click()
      await expect(rejected).toBeVisible()
      expect(saved(email).role).toBe('rejected')
      await undo(page, `${email} 계정을 거절했어요`)
      await expect(role('편집자')).toBeChecked()
      expect(saved(email).role).toBe('editor')
    })
  })
}

test('키보드로 거절하면 초점이 그 줄에 남고 한 번 더 눌러도 승인되지 않는다', async ({ page }) => {
  const email = addWaiting()
  const { reject, rejected } = await openMembers(page, email)
  await reject.focus()
  await page.keyboard.press('Enter')
  await expect(rejected).toBeFocused()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(700)
  expect(saved(email).role).toBe('rejected')
})

test('키보드로 승인하거나 거절한 줄에서 알림 없이도 승인 대기로 되돌린다', async ({ page }) => {
  const email = addWaiting()
  const member = await openMembers(page, email)
  const back = member.row.getByRole('button', { name: `${email} 승인 대기로 되돌리기`, exact: true })
  for (const [action, role, stops] of [
    ['accept', 'reader', 2],
    ['reject', 'rejected', 1],
  ] as const) {
    await member[action].focus()
    await page.keyboard.press('Enter')
    await expect(back).toBeEnabled()
    expect(saved(email).role).toBe(role)
    await expect(member.row.locator('[data-state=on]')).toBeFocused()
    for (let stop = 0; stop < stops; stop++) await page.keyboard.press('Tab')
    await expect(back).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(member.reject).toBeEnabled()
    await expect.poll(() => member.row.evaluate((row) => row.contains(document.activeElement))).toBe(true)
    expect(saved(email).role).toBe('pending')
  }
})

test('다른 관리자가 다시 거절한 뒤 다른 계정을 저장해도 그 줄의 되돌리기가 덮어쓰지 않는다', async ({ page }) => {
  const other = addWaiting()
  const email = addWaiting()
  const { row, reject, rejected } = await openMembers(page, email)
  const back = row.getByRole('button', { name: /승인 대기로 되돌리기$/ })
  await reject.click()
  await expect(rejected).toBeVisible()
  for (const role of ['reader', 'rejected'] as const) setRole(email, role)
  await memberRow(page, other).accept.click()
  await expect(memberRow(page, other).role('교인')).toBeChecked()
  await back.click()
  await expect(errorToast(page)).toContainText('그사이 계정이 바뀌어 되돌리지 않았어요')
  expect(saved(email).role).toBe('rejected')
  await back.click()
  await expect(reject).toBeEnabled()
  expect(saved(email).role).toBe('pending')
})

test('다른 관리자가 승인했다 다시 거절한 계정은 오래된 화면에서 승인되지 않는다', async ({ page }) => {
  const email = addWaiting()
  setRole(email, 'rejected')
  const { accept, role } = await openMembers(page, email)
  for (const next of ['reader', 'rejected'] as const) setRole(email, next)
  await accept.click()
  await expect(errorToast(page)).toContainText('그사이 계정이 바뀌어 저장하지 않았어요')
  expect(saved(email).role).toBe('rejected')
  await accept.click()
  await expect(role('교인')).toBeChecked()
  expect(saved(email).role).toBe('reader')
})

test('같은 교인에 연결된 두 계정은 어떤 순서로 거절하고 되돌려도 둘 다 다시 연결된다', () => {
  const orders = [[0], [0, 1], [1, 0]]
  for (const rejects of orders) {
    for (const restores of [rejects, [...rejects].reverse()]) {
      const person = addPerson()
      const emails = [addWaiting(person), addWaiting(person)]
      for (const index of rejects) setRole(emails[index], 'rejected')
      expect(emails.map(readLinkedPerson)).toEqual(emails.map((_, index) => (rejects.includes(index) ? '' : person)))
      for (const index of restores) setRole(emails[index], 'pending')
      expect(emails.map(readLinkedPerson)).toEqual([person, person])
    }
  }
})

test('거절한 뒤 새로 연결된 계정도 거절했다가 되돌리면, 먼저 되돌린 계정의 연결만 남는다', () => {
  const person = addPerson()
  const first = addWaiting(person)
  setRole(first, 'rejected')
  const second = addWaiting(person)
  setRole(second, 'rejected')
  setRole(first, 'pending')
  setRole(second, 'pending')
  expect([first, second].map(readLinkedPerson)).toEqual([person, ''])
})

for (const action of ['거절', '이름 저장'] as const) {
  test(`${action} 응답이 오기 전에 다른 관리자가 바꿨으면 그 줄의 되돌리기가 덮어쓰지 않는다`, async ({ page }) => {
    const person = addPerson()
    const other = addWaiting()
    const email = addWaiting()
    const { row, accept, reject, role } = await openMembers(page, email)
    if (action === '이름 저장') {
      await accept.click()
      await expect(role('교인')).toBeChecked()
      await row.getByRole('textbox').fill(person)
    }
    const last = action === '거절' ? 'rejected' : 'reader'
    await page.route(
      (url) => url.pathname.startsWith('/_serverFn/'),
      async (route) => {
        if (route.request().method() !== 'POST') return route.fallback()
        const response = await route.fetch()
        for (const next of ['editor', last] as const) setRole(email, next)
        await route.fulfill({ response })
      },
      { times: 1 },
    )
    await (action === '거절' ? reject : row.getByRole('button', { name: person })).click()
    await expect(row.getByRole('status')).toHaveText(action === '거절' ? '권한 저장됨' : '이름 저장됨')
    await memberRow(page, other).accept.click()
    await expect(memberRow(page, other).role('교인')).toBeChecked()
    await row.getByRole('button', { name: /승인 대기로 되돌리기$/ }).click()
    await expect(errorToast(page)).toContainText('그사이 계정이 바뀌어 되돌리지 않았어요')
    expect(saved(email).role).toBe(last)
  })
}

test('목록을 연 뒤 본인이 이름을 바꾼 계정은 이전 이름을 보고 승인할 수 없다', async ({ page, browser }) => {
  const email = newEmail('renamed')
  const own = await browser.newContext()
  const ownPage = await own.newPage()
  await logIn(ownPage, email, '처음 적은 이름')
  const token = await readAccessToken(ownPage)
  await own.close()
  const { row, accept } = await openMembers(page, email)
  expect((await request(token, 'POST', 'rpc/set_my_name', { p_name: '나중 이름' })).status).toBeLessThan(300)
  await accept.click()
  await expect(errorToast(page)).toContainText('지금 이름과 권한을 확인해 주세요')
  await expect(row.getByText('나중 이름')).toBeVisible()
  expect(saved(email).role).toBe('pending')
})

test('처리하는 사이 가입한 사람이 있어도 줄이 밀리지 않고, 묻는 사이 이름이 바뀌면 묻기를 멈춘다', async ({ page }) => {
  const email = addWaiting()
  const other = addWaiting()
  const { row } = await openMembers(page, other)
  const asked = memberRow(page, email).row
  await asked.getByRole('button', { name: /관리자로 승인$/ }).click()
  const promote = asked.getByRole('button', { name: '관리자로 올리기', exact: true })
  await expect(promote).toBeVisible()
  const top = () => row.evaluate((element) => element.getBoundingClientRect().top + scrollY)
  const before = await top()
  const late = addWaiting()
  runSql(
    `update public.profiles set display_name = '바뀐 이름', updated_at = now()
      where id = (select id from auth.users where email = :'email');`,
    { email },
  )
  await memberRow(page, other).reject.click()
  await expect(memberRow(page, other).rejected).toBeVisible()
  await expect(memberRow(page, late).row).toBeVisible()
  expect(await top()).toBe(before)
  await expect(asked.getByText('바뀐 이름')).toBeVisible()
  await expect(promote).toHaveCount(0)
  expect(saved(email).role).toBe('pending')
})

for (const width of [195, 390, 1440]) {
  test(`너비 ${width}에서 찾은 계정을 이어서 승인하고 거절해도 줄이 밀리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const key = `이어서${Date.now()}`
    const emails = Array.from({ length: 12 }, () => addWaiting())
    const inGroup = `id in (select id from auth.users where email = any (string_to_array(:'emails', ' ')))`
    runSql(`update public.profiles set display_name = :'key' where ${inGroup};`, { key, emails: emails.join(' ') })
    await openMembers(page, emails[0])
    await page.getByRole('searchbox', { name: '이름, 이메일로 찾기' }).fill(key)
    await expect(section(page, '승인 대기').getByText('찾은 계정 12개')).toBeVisible()
    const tops = () =>
      section(page, '승인 대기')
        .getByRole('listitem')
        .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().top + scrollY))
    const before = await tops()
    for (const [index, email] of emails.slice(0, 4).entries()) {
      const { accept, reject, rejected, role } = memberRow(page, email)
      await (index % 2 ? accept : reject).press('Enter')
      await expect(index % 2 ? role('교인') : rejected).toBeVisible()
      expect(await tops()).toEqual(before)
    }
  })
}

for (const width of [195, 390, 1440]) {
  test(`너비 ${width}에서 승인하거나 거절해도 줄 높이가 그대로라 아래 줄이 밀리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const linked = addWaiting(addPerson())
    const unlinked = addWaiting()
    const unlinkedName = addWaiting(addPerson())
    runSql(
      `update public.profiles set person_id = null where id = (select id from auth.users where email = :'email');`,
      { email: unlinkedName },
    )
    const longNames = [
      '이름검토'.repeat(8),
      '긴 이름 검토'.repeat(5),
      'LongName'.repeat(5),
      '가나다 라마바 사아자',
    ].map((name) => {
      const email = addWaiting()
      runSql(
        `update public.profiles set display_name = :'name' where id = (select id from auth.users where email = :'email');`,
        { email, name },
      )
      return email
    })
    const approved = addWaiting(addPerson())
    setRole(approved, 'editor')
    const turnedDown = addWaiting()
    setRole(turnedDown, 'rejected')
    await openMembers(page, linked)
    const height = (email: string) => memberRow(page, email).row.evaluate((row) => row.getBoundingClientRect().height)
    for (const email of [linked, unlinked, unlinkedName, ...longNames]) {
      const { accept, reject, rejected, role, row } = memberRow(page, email)
      const before = await height(email)
      await reject.press('Enter')
      await expect(rejected).toBeVisible()
      expect(await height(email), '거절').toBe(before)
      const back = row.getByRole('button', { name: /승인 대기로 되돌리기$/ })
      await expect(back).toBeEnabled()
      await back.press('Enter')
      await expect(reject).toBeEnabled()
      await accept.press('Enter')
      await expect(role('교인')).toBeChecked()
      expect(await height(email), '승인').toBe(before)
    }
    const editor = memberRow(page, approved)
    const before = await height(approved)
    await editor.reject.press('Enter')
    expect(await height(approved), '거절 묻기').toBe(before)
    await editor.confirmReject.press('Enter')
    await expect(editor.rejected).toBeVisible()
    expect(await height(approved), '승인한 계정 거절').toBe(before)
    const again = memberRow(page, turnedDown)
    const rejectedHeight = await height(turnedDown)
    await again.accept.press('Enter')
    await expect(again.role('교인')).toBeChecked()
    expect(await height(turnedDown), '거절한 계정 승인').toBe(rejectedHeight)
  })
}

test('내 정보는 승인 대기, 교인, 거절됨에 맞는 안내를 보여 주고 거절됨에는 이름 칸이 없다', async ({ page }) => {
  const email = newEmail('status')
  await logIn(page, email, '상태 시험')
  const name = page.getByLabel('표시 이름')
  for (const [role, label, note, editable] of [
    ['pending', '승인 대기', '관리자가 계정을 확인하고 있어요.', true],
    ['reader', '교인', '고치기는 편집자가 해요.', true],
    ['rejected', '거절됨', '승인되지 않은 계정이에요.', false],
  ] as const) {
    setRole(email, role)
    await page.goto('/me')
    await expect(page.getByRole('main').getByText(label, { exact: true })).toBeVisible()
    await expect(page.getByText(note)).toBeVisible()
    await expect(name).toHaveCount(editable ? 1 : 0)
  }
})

test('교인은 표시 이름을 바꾸고, 그사이 거절되면 저장되지 않는다', async ({ page }) => {
  const email = newEmail('rename')
  await logIn(page, email, '처음 이름')
  setRole(email, 'reader')
  await page.goto('/me')
  const input = page.getByLabel('표시 이름')
  const save = page.getByRole('main').getByRole('button', { name: '저장', exact: true })
  await waitForReact(input)
  await input.fill('바꾼 이름')
  await save.click()
  await expect(page.getByText('저장했어요.')).toBeVisible()
  expect(saved(email).display_name).toBe('바꾼 이름')
  setRole(email, 'rejected')
  await input.fill('거절 뒤 이름')
  await save.click()
  await expect(page.getByText('승인되지 않은 계정이에요.')).toBeVisible()
  await expect(input).toHaveCount(0)
  expect(saved(email).display_name).toBe('바꾼 이름')
})

test('거절된 사람은 다시 로그인해도 거절됨이고 이름을 묻는 화면에 갇히지 않는다', async ({ page }) => {
  const email = newEmail('again')
  await logIn(page, email)
  setRole(email, 'rejected')
  runSql(
    `update public.profiles set display_name = '' where id = (select id from auth.users where email = :'email');`,
    {
      email,
    },
  )
  await page.context().clearCookies()
  await page.waitForTimeout(MAIL_INTERVAL_MS)
  await enterCode(page, email, 2)
  await expect(page).toHaveURL('/me')
  await expect(page.getByText('승인되지 않은 계정이에요.')).toBeVisible()
  await page.goto('/more')
  await expect(page.getByRole('link', { name: /거절됨 · 내 정보/ })).toBeVisible()
  await expect(page.getByText('이름을 알려 주세요')).toHaveCount(0)
  expect(saved(email).role).toBe('rejected')
})

test('거절하면 연결이 풀려 진짜 교인이 연결되고, 되돌려도 그 연결을 빼앗지 않는다', async ({ page, browser }) => {
  const person = addPerson()
  const email = addWaiting(person)
  expect(readLinkedPerson(email)).toBe(person)
  const { reject, rejected } = await openMembers(page, email)
  await reject.click()
  await expect(rejected).toBeVisible()
  expect(readLinkedPerson(email)).toBe('')
  expect(saved(email).held).toBe(person)

  const real = newEmail('real')
  const other = await browser.newContext()
  await logIn(await other.newPage(), real, person)
  await other.close()
  expect(readLinkedPerson(real)).toBe(person)

  await undo(page, '계정을 거절했어요')
  await expect(reject).toBeEnabled()
  expect(saved(email)).toMatchObject({ role: 'pending', held: null })
  expect([email, real].map(readLinkedPerson)).toEqual(['', person])
})

test('거절된 계정은 직접 요청해도 아무것도 못 고치고, 되돌리면 연결과 메뉴 역할이 돌아온다', async ({ page }) => {
  const person = addPerson()
  const email = newEmail('direct')
  await logIn(page, email, person)
  const token = await readAccessToken(page)
  const id = runSql(`select id from auth.users where email = :'email';`, { email })
  setRole(email, 'reader')
  runSql(`insert into public.module_members (user_id, module, role) values (:'id', 'sample', 'writer');`, { id })
  const addNote = () => request(token, 'POST', 'sample_notes', { title: '승인 시험' })
  const rename = (name: string) => request(token, 'PATCH', `profiles?id=eq.${id}`, { display_name: name })
  const ownRows = () =>
    Promise.all(
      ['module_members', 'rule_assist_calls', 'bulletin_style_calls'].map(
        async (table) => (await request(token, 'GET', `${table}?select=user_id&user_id=eq.${id}`)).body,
      ),
    )
  runSql(
    `insert into public.rule_assist_calls (user_id, board_id, model) values (:'id', 'serving', 'test');
    insert into public.bulletin_style_calls (user_id, model) values (:'id', 'test');`,
    { id },
  )
  const mine = [{ user_id: id }]
  const assign = () => request(token, 'POST', 'rpc/set_assignments', { p_items: [] })
  expect((await addNote()).status).toBe(201)
  expect((await rename('직접 바꾼 이름')).status).toBe(403)
  expect((await assign()).status).toBe(403)
  expect(await ownRows()).toEqual([mine, mine, mine])
  const clock = { updated_at: '2026-01-01T00:00:00Z' }
  expect((await request(token, 'PATCH', `profiles?id=eq.${id}`, clock)).status).toBe(403)
  expect(readLinkedPerson(email)).toBe(person)

  setRole(email, 'rejected')
  const before = saved(email)
  const readProfile = (columns: string) => request(token, 'GET', `profiles?select=${columns}&id=eq.${id}`)
  expect((await readProfile('role')).body).toEqual([{ role: 'rejected' }])
  for (const column of ['rejected_person_id', 'rejected_person_peers', '*']) {
    expect((await readProfile(column)).status, column).toBe(403)
  }
  expect(await ownRows()).toEqual([[], [], []])
  expect((await addNote()).status).toBe(403)
  expect((await request(token, 'GET', 'sample_notes?select=id')).body).toEqual([])
  expect((await rename('거절 뒤 이름')).status).toBe(403)
  expect((await request(token, 'POST', 'rpc/set_my_name', { p_name: person })).status).toBe(403)
  expect((await request(token, 'PATCH', `profiles?id=eq.${id}`, { role: 'admin' })).status).toBe(403)
  expect((await assign()).status).toBe(403)
  expect(saved(email)).toEqual(before)
  expect(readLinkedPerson(email)).toBe('')

  setRole(email, 'reader')
  expect(await ownRows()).toEqual([mine, mine, mine])
  expect(readLinkedPerson(email)).toBe(person)
  expect((await addNote()).status).toBe(201)
})

test('관리자도 거절된 계정을 교인 명단과 연결하지 못한다', async ({ page }) => {
  const person = addPerson()
  const email = addWaiting()
  setRole(email, 'rejected')
  await logInAs(page, { role: 'admin' })
  const id = runSql(`select id from auth.users where email = :'email';`, { email })
  const personId = runSql(`select id from public.people where name = :'person';`, { person })
  const values = { p_user_id: id, p_person_id: personId }
  expect((await request(await readAccessToken(page), 'POST', 'rpc/admin_set_member_person', values)).status).toBe(400)
  expect(readLinkedPerson(email)).toBe('')
})
