import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'

import { test as base, type Cookie, expect, type Locator, type Page } from '@playwright/test'

export { expect }

export const SUPABASE_URL = 'http://127.0.0.1:55321'
const MAIL_URL = 'http://127.0.0.1:55324'
export const DB_CONTAINER = 'supabase_db_durein-e2e'
const ALLOWED_HOSTS = ['localhost:3100', '127.0.0.1:55321']

function isOutside(url: URL) {
  return /^(https?|wss?):$/.test(url.protocol) && !ALLOWED_HOSTS.includes(url.host)
}

export const test = base.extend<{ outsideRequests: string[] }>({
  serviceWorkers: 'block',
  outsideRequests: [
    async ({ context }, provide) => {
      const outside: string[] = []
      context.on('request', (request) => {
        if (isOutside(new URL(request.url()))) outside.push(request.url())
      })
      await context.route(isOutside, (route) => route.abort())
      await context.routeWebSocket(isOutside, async (socket) => {
        outside.push(socket.url())
        await socket.close()
      })
      await provide(outside)
      expect(outside, '허용하지 않은 주소로 보낸 요청').toEqual([])
    },
    { auto: true },
  ],
})

export async function waitForReact(target: Locator) {
  await expect
    .poll(() => target.evaluate((element) => Object.keys(element).some((key) => key.startsWith('__reactProps'))), {
      message: 'React가 화면에 붙기를 기다린다',
    })
    .toBe(true)
}

async function readLoginMail(email: string, count = 1) {
  let text = ''
  await expect(async () => {
    const found = await fetch(`${MAIL_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    const { messages } = (await found.json()) as { messages: { ID: string }[] }
    expect(messages, `${email}로 온 메일`).toHaveLength(count)
    const mail = await fetch(`${MAIL_URL}/api/v1/message/${messages[0].ID}`)
    text = ((await mail.json()) as { Text: string }).Text
  }).toPass({ timeout: 10_000 })
  return text
}

function findCode(text: string) {
  return text.match(/\b\d{6}\b/)?.[0] ?? ''
}

let mailReady = false

async function waitForMailTemplate() {
  if (mailReady) return
  let count = 0
  await expect(async () => {
    const email = `mail-check-${Date.now()}-${count++}@example.com`
    const sent = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
      method: 'POST',
      headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '', 'content-type': 'application/json' },
      body: JSON.stringify({ email, create_user: true }),
    })
    expect(sent.status, '확인용 로그인 메일 요청').toBe(200)
    expect(findCode(await readLoginMail(email)), '로그인 메일 템플릿이 준비돼 6자리 코드가 온다').not.toBe('')
  }).toPass({ timeout: 30_000, intervals: [2_000] })
  mailReady = true
}

export async function enterCode(page: Page, email: string, mails = 1) {
  await waitForMailTemplate()
  await page.goto('/login?next=/me')
  const send = page.getByRole('button', { name: '로그인 메일 받기' })
  await waitForReact(send)
  await page.getByLabel('이메일').fill(email)
  await send.click()
  await page.getByLabel('코드').fill(findCode(await readLoginMail(email, mails)))
  await page.getByRole('button', { name: '코드로 로그인' }).click()
}

export async function logIn(page: Page, email: string, name = '시험 계정') {
  await enterCode(page, email)
  const start = page.getByRole('button', { name: '시작하기' })
  await waitForReact(start)
  await page.getByLabel('이름').fill(name)
  await start.click()
  await expect(page).toHaveURL('/me')
}

export async function readAccessToken(page: Page) {
  const cookies = await page.context().cookies()
  const value = cookies
    .filter(({ name }) => /^sb-.+-auth-token(\.\d+)?$/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
    .map((cookie) => cookie.value)
    .join('')
  const session = JSON.parse(Buffer.from(value.replace(/^base64-/, ''), 'base64url').toString()) as {
    access_token: string
  }
  return session.access_token
}

function queryAccount(email: string, input: string) {
  return execFileSync(
    'docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', `email=${email}`],
    { encoding: 'utf8', input },
  ).trim()
}

export function makeEditor(email: string) {
  const role = queryAccount(
    email,
    `update public.profiles set role = 'editor'
      where id = (select id from auth.users where email = :'email') returning role;`,
  )
  expect(role, `${email}의 역할`).toBe('editor')
}

export function readLinkedPerson(email: string) {
  return queryAccount(
    email,
    `select p.name from public.profiles f
      join auth.users u on u.id = f.id
      join public.people p on p.id = f.person_id
      where u.email = :'email';`,
  )
}

export const PHONE = { viewport: { width: 390, height: 844 } }
export const DESKTOP = { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false }
export const SIZES = [
  { name: '휴대폰 390x844', use: PHONE },
  { name: '컴퓨터 1440x900', use: DESKTOP },
]

export function runSql(query: string, values: Record<string, string> = {}) {
  const variables = Object.entries(values).flatMap(([name, value]) => ['-v', `${name}=${value}`])
  return execFileSync(
    'docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1', ...variables],
    { encoding: 'utf8', input: query },
  ).trim()
}

export function readJson<T>(query: string, values: Record<string, string> = {}) {
  return JSON.parse(runSql(`select coalesce(json_agg(found), '[]') from (${query}) found;`, values)) as T[]
}

export async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
  const client = await page.context().newCDPSession(page)
  const steps = 10
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
  for (let step = 1; step <= steps; step++) {
    const point = { x: from.x + (by.x * step) / steps, y: from.y + (by.y * step) / steps }
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await client.detach()
}

export type Role = 'pending' | 'reader' | 'editor' | 'admin' | 'rejected'
type Account = { role: Role; displayName?: string }

const sessions = new Map<string, { email: string; cookies: Cookie[] }>()
let accounts = 0

export function newEmail(name: string) {
  return `${name}-${Date.now()}-${accounts++}@example.com`
}

export async function logInAs(page: Page, { role, displayName = '' }: Account) {
  const key = `${role}|${displayName}`
  const saved = sessions.get(key)
  if (saved) {
    await page.context().addCookies(saved.cookies)
    return saved.email
  }
  const email = newEmail(role)
  await logIn(page, email)
  runSql(
    `update public.profiles set role = :'role', display_name = :'name'
      where id = (select id from auth.users where email = :'email');`,
    { role, name: displayName, email },
  )
  sessions.set(key, { email, cookies: await page.context().cookies() })
  return email
}

export function week(offset: number) {
  const today = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())}T00:00:00Z`)
  today.setUTCDate(today.getUTCDate() - today.getUTCDay() + offset * 7)
  return today.toISOString().slice(0, 10)
}

export function shortDate(date: string) {
  const [, month, day] = date.split('-').map(Number)
  return `${month}/${day}`
}

const EXTRA_ROLE = '시험 역할'

export function resetBoards() {
  runSql(
    `delete from public.duty_assignments where date >= :'from';
    delete from public.duty_dates where date >= :'from';
    delete from public.duty_roles where name like :'role' || ' %';`,
    { from: week(13), role: EXTRA_ROLE },
  )
}

export function addRoles(count: number) {
  runSql(
    `insert into public.duty_roles (board_id, name, group_name, sort)
      select board, :'role' || ' ' || n, '추가', 1000 + n
      from unnest(array['serving', 'volunteer']) board cross join generate_series(1, :count) n;`,
    { role: EXTRA_ROLE, count: String(count) },
  )
  return `${EXTRA_ROLE} ${count}`
}

type Week = { date: string; status: 'draft' | 'published'; label?: string; person?: string }

export function addWeeks(weeks: Week[]) {
  runSql(
    `create temporary table added as
      select * from json_to_recordset(:'weeks') as w (date date, status text, label text, person text);
    insert into public.duty_dates (board_id, date, status, label, published_at)
      select board, date, status, label, case when status = 'published' then now() end
      from added cross join unnest(array['serving', 'volunteer']) board
      on conflict (board_id, date) do update set status = excluded.status, label = excluded.label;
    insert into public.duty_assignments (role_id, date, value)
      select r.id, added.date, added.person from added
      join lateral (
        select distinct on (board_id) id from public.duty_roles where scheduled order by board_id, sort
      ) r on true
      where added.person is not null;`,
    { weeks: JSON.stringify(weeks) },
  )
}

export function startClearingWeek(date: string) {
  return holdSql(`delete from public.duty_assignments where date = :'date' returning 'cleared';`, { date })
}

export async function holdSql(query: string, values: Record<string, string> = {}) {
  const psql = ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1']
  const variables = Object.entries(values).flatMap(([name, value]) => ['-v', `${name}=${value}`])
  const session = spawn('docker', [...psql, ...variables], { stdio: ['pipe', 'pipe', 'inherit'] })
  const exit = once(session, 'exit')
  session.stdin.write(`begin; ${query}\n`)
  await once(session.stdout, 'data')
  return async function commit() {
    session.stdin.end('commit;\n')
    expect((await exit)[0], 'DB를 붙잡은 연결').toBe(0)
  }
}

export function waitingForLock() {
  return Number(runSql(`select count(*) from pg_stat_activity where wait_event_type = 'Lock';`))
}

export type SavedDate = { date: string; status: string; label: string | null; skip: boolean; published: boolean }

export function savedDates() {
  return readJson<SavedDate>(
    `select date, status, label, skip, published_at is not null as published
      from public.duty_dates where board_id = 'serving' order by date`,
  )
}

export async function pressTool(page: Page, name: string | RegExp) {
  const tool = page.getByRole('button', { name }).first()
  const more = page.locator('main header').getByRole('button', { name: '더보기' })
  await waitForReact(page.getByRole('table'))
  if (await more.isVisible()) {
    await more.click()
    await page.getByRole('menuitem', { name }).click()
  } else await tool.click()
}

export function successToast(page: Page) {
  return page.locator('[data-sonner-toast][data-type="success"]')
}

export function errorToast(page: Page) {
  return page.locator('[data-sonner-toast][data-type="error"]')
}

export function dateHeader(page: Page, date: string) {
  return page.locator(`th[data-date="${date}"]`)
}

export async function shownDates(page: Page) {
  return page.locator('th[data-date]').evaluateAll((heads) => heads.map((head) => head.getAttribute('data-date')))
}

export async function firstRoleCell(page: Page, date: string) {
  const index = (await shownDates(page)).indexOf(date)
  expect(index, `${date} 열의 자리`).toBeGreaterThanOrEqual(0)
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('button', { name: '사회', exact: true }) })
    .first()
  return row.getByRole('cell').nth(index)
}

export async function expectEasyToTap(target: Locator) {
  const size = await target.evaluate((element) => ({
    height: (element as HTMLElement).offsetHeight,
    font: parseFloat(getComputedStyle(element).fontSize),
  }))
  expect(size.height, '누르는 곳의 높이').toBeGreaterThanOrEqual(44)
  expect(size.font, '글자 크기').toBeGreaterThanOrEqual(16)
}

export async function expectFocusAboveMenu(page: Page, stops: number) {
  const covered: string[] = []
  for (let stop = 0; stop < stops; stop++) {
    await page.keyboard.press('Tab')
    const hidden = await page.evaluate(() => {
      const focused = document.activeElement
      const menu = [...document.querySelectorAll('nav')].find((nav) => getComputedStyle(nav).position === 'fixed')
      if (!focused || !menu || !document.querySelector('main')?.contains(focused)) return null
      const box = focused.getBoundingClientRect()
      const covers = box.bottom > menu.getBoundingClientRect().top
      return covers ? (focused.getAttribute('aria-label') ?? focused.textContent) : null
    })
    if (hidden) covered.push(hidden)
  }
  expect(covered, '하단 메뉴에 가려진 칸').toEqual([])
}

export function addMyDutyThisWeek(person: string) {
  const today = readJson<{ date: string }>(
    `select d + (7 - extract(dow from d)::int) % 7 as date from (select (now() at time zone 'Asia/Seoul')::date as d) t`,
  )[0].date
  const role = addRoles(1)
  runSql(
    `insert into public.duty_assignments (role_id, date, value)
      select id, :'date', :'person' from public.duty_roles where name = :'role' and board_id = 'serving';`,
    { date: today, person, role },
  )
  return role
}

export function myDates(board: 'serving' | 'volunteer', person: string) {
  return readJson<{ date: string }>(
    `select distinct a.date from public.duty_assignments a
      join public.duty_roles r on r.id = a.role_id
      join public.duty_dates d on d.board_id = r.board_id and d.date = a.date
      where r.board_id = :'board' and d.status = 'published' and not d.skip
        and a.date >= (now() at time zone 'Asia/Seoul')::date
          - (select max(day_offset) from public.duty_roles where board_id = :'board')
        and (a.value = :'person' or a.unit_id in (
          select m.unit_id from public.unit_members m join public.people p on p.id = m.person_id where p.name = :'person'
        ))
      order by a.date`,
    { board, person },
  ).map(({ date }) => date)
}

export async function showOnlyMine(page: Page, name?: string) {
  const button = page.getByRole('button', { name: '내 것만', exact: true })
  await waitForReact(button)
  await button.click()
  if (name) {
    await page.getByRole('textbox', { name: '이름' }).fill(name)
    await page.getByRole('button', { name: '확인', exact: true }).click()
  }
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}
