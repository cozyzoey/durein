import { execFileSync } from 'node:child_process'

import { test as base, expect, type Locator, type Page } from '@playwright/test'

export { expect }

export const SUPABASE_URL = 'http://127.0.0.1:55321'
const MAIL_URL = 'http://127.0.0.1:55324'
const DB_CONTAINER = 'supabase_db_durein-e2e'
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

async function readLoginMail(email: string) {
  let text = ''
  await expect(async () => {
    const found = await fetch(`${MAIL_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    const { messages } = (await found.json()) as { messages: { ID: string }[] }
    expect(messages, `${email}로 온 메일`).toHaveLength(1)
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

export async function logIn(page: Page, email: string, name = '시험 계정') {
  await waitForMailTemplate()
  await page.goto('/login?next=/me')
  const send = page.getByRole('button', { name: '로그인 메일 받기' })
  await waitForReact(send)
  await page.getByLabel('이메일').fill(email)
  await send.click()
  await page.getByLabel('코드').fill(findCode(await readLoginMail(email)))
  await page.getByRole('button', { name: '코드로 로그인' }).click()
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
