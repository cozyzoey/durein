import type { Browser, Page, Request } from '@playwright/test'

import {
  addWeeks,
  expect,
  logInAs,
  newEmail,
  logIn,
  pressTool,
  resetBoards,
  runSql,
  SIZES,
  successToast,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const BOARD = '/roster/volunteer'
const PERSON = '봉사 시험 담당'
const DATE = week(14)
const PRIVATE = 'private, no-store'

test.beforeEach(() => {
  resetBoards()
  addWeeks([{ date: DATE, status: 'published', person: PERSON }])
})

test.afterEach(resetBoards)

function ruleVersions() {
  return Number(runSql(`select count(*) from public.rule_documents where board_id = 'volunteer';`))
}

function clearTestRules() {
  runSql(`delete from public.rule_documents where board_id = 'volunteer' and body like '봉사 시험 규칙 %';`)
}

async function replay(page: Page, request: Request) {
  const headers = { ...(await request.allHeaders()) }
  for (const name of Object.keys(headers)) {
    if (name.startsWith(':') || ['cookie', 'content-length', 'host'].includes(name)) delete headers[name]
  }
  const response = await page.request.fetch(request.url(), {
    method: request.method(),
    headers,
    data: request.postDataBuffer() ?? undefined,
    maxRedirects: 0,
  })
  return { cache: response.headers()['cache-control'], body: await response.text() }
}

async function openAs(browser: Browser, role: 'anonymous' | 'pending') {
  const context = await browser.newContext({ baseURL: 'http://localhost:3100' })
  const page = await context.newPage()
  if (role === 'pending') await logIn(page, newEmail('pending'))
  return page
}

function askAssistant(page: Page, boardId: string) {
  return page.request.post('/api/rule-assist', {
    data: { boardId, messages: [{ role: 'assistant', text: '권한만 확인' }] },
  })
}

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    test('편집자가 메뉴에서 봉사표를 열어 칸을 고치고 이력과 규칙을 본다', async ({ page }) => {
      await logInAs(page, { role: 'editor' })
      await page.goto('/roster/serving')
      const menu = page.getByRole('navigation').filter({ visible: true })
      await waitForReact(menu.getByRole('link', { name: '섬김표', exact: true }))
      await expect(menu.getByRole('link', { name: '주보', exact: true })).toHaveCount(0)
      await menu.getByRole('link', { name: '봉사표', exact: true }).click()
      await expect(page).toHaveURL(BOARD)
      await expect(page.getByRole('cell', { name: PERSON })).toHaveCount(1)

      const edit = page.locator('main header').getByRole('button', { name: '편집', exact: true })
      await waitForReact(edit)
      await edit.click()
      await expect(page).toHaveURL(`${BOARD}/edit`)
      const cell = page.getByRole('cell', { name: PERSON }).getByRole('button')
      await cell.click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('담당', { exact: true }).fill('바꾼 담당')
      await dialog.getByRole('button', { name: '저장', exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await expect(page.getByRole('cell', { name: '바꾼 담당' })).toHaveCount(1)

      await pressTool(page, '변경 이력')
      await expect(page.getByRole('dialog', { name: '봉사표 변경 이력' }).getByText('바꾼 담당').first()).toBeVisible()
      await page.keyboard.press('Escape')
      await pressTool(page, '배정 규칙')
      await expect(page.getByRole('dialog').getByLabel('규칙 문서')).toBeVisible()
    })

    test('편집자의 전체 화면에 봉사표만 늘고 주보는 없다', async ({ page }) => {
      await logInAs(page, { role: 'editor' })
      await page.goto('/more')
      const main = page.getByRole('main')
      await expect(main.getByRole('link', { name: '봉사표 편집' })).toBeVisible()
      await expect(main.getByRole('button', { name: '봉사표 변경 이력' })).toBeVisible()
      await expect(main.getByRole('link', { name: '주보 편집' })).toHaveCount(0)
      await expect(main.getByRole('link', { name: '사람·팀' })).toHaveCount(0)
    })
  })
}

for (const role of ['anonymous', 'pending'] as const) {
  test(`${role} 계정에는 봉사표 메뉴, 화면, 서버 응답이 나오지 않는다`, async ({ page, browser }) => {
    await logInAs(page, { role: 'editor' })
    await page.goto('/roster/serving')
    const link = page
      .getByRole('navigation')
      .filter({ visible: true })
      .getByRole('link', { name: '봉사표', exact: true })
    await waitForReact(link)
    const reading = page.waitForRequest(
      (request) => request.url().includes('/_serverFn/') && /volunteer/.test(decodeURIComponent(request.url())),
    )
    await link.click()
    const read = await reading
    await expect(page.getByRole('cell', { name: PERSON })).toHaveCount(1)
    expect(await replay(page, read)).toEqual({ cache: PRIVATE, body: expect.stringContaining(PERSON) })

    await page.goto(`${BOARD}/edit?panel=rules`)
    const doc = page.getByRole('dialog').getByLabel('규칙 문서')
    await waitForReact(doc)
    await doc.fill(`봉사 시험 규칙 ${role} ${Date.now()}`)
    const saving = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().includes('/_serverFn/'),
    )
    await page.getByRole('dialog').getByRole('button', { name: /저장/ }).first().click()
    const save = await saving
    await expect(successToast(page)).toBeVisible()
    clearTestRules()
    const before = ruleVersions()
    await replay(page, save)
    expect(ruleVersions(), '편집자로 다시 보낸 저장').toBe(before + 1)
    clearTestRules()

    const other = await openAs(browser, role)
    expect((await replay(other, read)).body).not.toContain(PERSON)
    await replay(other, save)
    expect(ruleVersions()).toBe(before)
    expect((await askAssistant(other, 'volunteer')).status()).toBe(403)

    const document = await other.request.get(BOARD, { maxRedirects: 0 })
    expect(document.status()).toBe(307)
    expect(document.headers()['cache-control']).toBe(PRIVATE)
    expect(await document.text()).not.toContain(PERSON)

    await other.goto('/more')
    await expect(other.getByRole('link', { name: '섬김표', exact: true }).filter({ visible: true })).toHaveCount(1)
    await expect(other.getByText('봉사표')).toHaveCount(0)
    await other.goto(`${BOARD}/edit`)
    await expect(other).toHaveURL((url) => url.pathname === (role === 'anonymous' ? '/login' : '/roster/serving'))
    await other.context().close()
  })
}

test('편집자와 관리자가 본 봉사표는 공용 캐시에 남지 않는다', async ({ page }) => {
  for (const role of ['editor', 'admin'] as const) {
    await page.context().clearCookies()
    await logInAs(page, { role })
    for (const path of [BOARD, `${BOARD}/edit`]) {
      const response = await page.request.get(path, { maxRedirects: 0 })
      expect(response.status(), `${role} ${path}`).toBe(200)
      expect(response.headers()['cache-control'], `${role} ${path}`).toBe(PRIVATE)
    }
    expect((await askAssistant(page, 'volunteer')).status(), role).toBe(400)
  }
})

test('편집자에게 주보, 템플릿, 인쇄, 스타일 도우미는 열리지 않고 관리자에게는 열린다', async ({ page }) => {
  const closed = ['/bulletins', '/bulletins/new', '/bulletins/templates']
  await logInAs(page, { role: 'editor' })
  for (const path of [...closed, '/print/00000000-0000-0000-0000-000000000000']) {
    const response = await page.request.get(path, { maxRedirects: 0 })
    expect(response.headers().location, path).toMatch(/\/roster\/serving$/)
  }
  expect((await page.request.post('/api/bulletin-style', { data: {} })).status()).toBe(403)

  await page.context().clearCookies()
  await logInAs(page, { role: 'admin' })
  for (const path of closed) expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(200)
  expect((await page.request.post('/api/bulletin-style', { data: {} })).status()).not.toBe(403)
})
