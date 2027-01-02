import type { Page, Request } from '@playwright/test'

import {
  addWeeks,
  dateHeader,
  expect,
  logInAs,
  pressTool,
  resetBoards,
  runSql,
  shownDates,
  showOnlyMine,
  SIZES,
  successToast,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const BOARD = '/roster/volunteer'
const PERSON = '봉사 시험 담당'
const DRAFT_PERSON = '공개 전 시험 담당'
const DATE = week(14)
const DRAFT_DATE = week(15)
const PUBLIC = 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'
const PRIVATE = 'private, no-store'
const BOARDS = [
  { id: 'serving', label: '섬김표', path: '/roster/serving', info: '담당자·규칙' },
  { id: 'volunteer', label: '봉사표', path: BOARD, info: '배정 규칙' },
]

test.beforeEach(() => {
  resetBoards()
  addWeeks([
    { date: DATE, status: 'published', person: PERSON },
    { date: DRAFT_DATE, status: 'draft', person: DRAFT_PERSON },
  ])
})

test.afterEach(resetBoards)

function ruleVersions(board: string) {
  return Number(runSql(`select count(*) from public.rule_documents where board_id = :'board';`, { board }))
}

function clearTestRules() {
  runSql(`delete from public.rule_documents where body like '봉사 시험 규칙 %';`)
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

    test('편집자의 전체 화면에 봉사표 편집이 있고 주보는 없다', async ({ page }) => {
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

type ReaderRole = 'anonymous' | 'pending' | 'editor' | 'admin'

async function become(page: Page, role: ReaderRole) {
  await page.context().clearCookies()
  if (role !== 'anonymous') await logInAs(page, { role })
}

for (const { name, use } of SIZES) {
  for (const role of ['anonymous', 'pending'] as const) {
    test.describe(`${name} ${role}`, () => {
      test.use(use)

      for (const board of BOARDS) {
        test(`메뉴에서 ${board.label}를 열어 읽기만 한다`, async ({ page }) => {
          runSql(`delete from public.assignment_changes where board_id = :'board';`, { board: board.id })
          await become(page, role)
          await page.goto('/more')
          const menu = page.getByRole('navigation').filter({ visible: true })
          const link = menu.getByRole('link', { name: board.label, exact: true })
          await waitForReact(link)
          await expect(menu.getByRole('link', { name: '주보', exact: true })).toHaveCount(0)
          await expect(page.getByRole('main').getByRole('link', { name: /편집$/ })).toHaveCount(0)
          await link.click()
          await expect(page).toHaveURL(board.path)
          await expect(page.getByRole('cell', { name: PERSON })).toHaveCount(1)
          await expect(page.getByText(DRAFT_PERSON)).toHaveCount(0)
          await expect(dateHeader(page, DRAFT_DATE)).toHaveCount(0)
          const header = page.locator('main header')
          await expect(header.getByRole('button', { name: '편집', exact: true })).toHaveCount(0)
          await expect(header.getByRole('button', { name: '더보기' })).toHaveCount(0)

          await header.getByRole('button', { name: '변경 이력' }).click()
          const history = page.getByRole('dialog', { name: `${board.label} 변경 이력` })
          await expect(history.getByText('아직 바뀐 내용이 없어요.')).toBeVisible()
          await page.keyboard.press('Escape')
          await header.getByRole('button', { name: board.info }).click()
          const info = page.getByRole('dialog', { name: /배정 규칙$/ })
          if (board.id === 'serving') await info.getByText('배정 규칙', { exact: true }).click()
          await expect(info.getByText(/^v\d+, /)).toBeVisible()
          await page.keyboard.press('Escape')

          await showOnlyMine(page, PERSON)
          await expect.poll(() => shownDates(page)).toEqual([DATE])
        })
      }
    })
  }
}

for (const board of BOARDS) {
  test(`${board.label} 변경 이력에서 공개 전 변경과 되돌리기는 편집자에게만 보인다`, async ({ page }) => {
    for (const role of ['anonymous', 'pending', 'editor'] as const) {
      await become(page, role)
      await page.goto(board.path)
      if (role === 'editor') {
        await expect(page.locator('main header').getByRole('button', { name: '편집', exact: true })).toBeVisible()
      }
      await pressTool(page, '변경 이력')
      const history = page.getByRole('dialog', { name: `${board.label} 변경 이력` })
      await expect(history.getByText(PERSON).first(), role).toBeVisible()
      const editor = role === 'editor'
      expect((await history.getByText(DRAFT_PERSON).count()) > 0, role).toBe(editor)
      expect((await history.getByRole('button', { name: '되돌리기' }).count()) > 0, role).toBe(editor)
    }
  })
}

async function readAccess(page: Page, board: (typeof BOARDS)[number]) {
  const read = await page.request.get(board.path, { maxRedirects: 0 })
  const body = await read.text()
  const edit = await page.request.get(`${board.path}/edit`, { maxRedirects: 0 })
  return {
    read: [read.status(), read.headers()['cache-control'], body.includes(PERSON), body.includes(DRAFT_PERSON)],
    edit: [edit.status(), edit.headers()['cache-control'], edit.headers().location?.replaceAll(board.id, '<표>')],
    assistant: (await askAssistant(page, board.id)).status(),
  }
}

const READ = [200, PUBLIC, true, false]
const OPEN = { read: READ, edit: [200, PRIVATE, undefined], assistant: 400 }

test('역할마다 섬김표와 봉사표의 읽기, 편집, AI 도우미, 캐시 결과가 같다', async ({ page }) => {
  const expected = {
    anonymous: {
      read: READ,
      edit: [307, PRIVATE, expect.stringMatching(/\/login\?next=%2Froster%2F<표>%2Fedit$/)],
      assistant: 403,
    },
    pending: { read: READ, edit: [307, PRIVATE, expect.stringMatching(/\/me$/)], assistant: 403 },
    editor: OPEN,
    admin: OPEN,
  }
  for (const role of ['anonymous', 'pending', 'editor', 'admin'] as const) {
    await become(page, role)
    for (const board of BOARDS) expect(await readAccess(page, board), `${role} ${board.label}`).toEqual(expected[role])
  }
})

for (const board of BOARDS) {
  test(`편집자의 ${board.label} 편집 요청을 비로그인과 승인 대기로 다시 보내면 막힌다`, async ({ page }) => {
    const isServerFn = (request: Request) => request.url().includes('/_serverFn/')
    await become(page, 'editor')
    await page.goto(board.path)
    const edit = page.locator('main header').getByRole('button', { name: '편집', exact: true })
    await waitForReact(edit)
    const loading = page.waitForRequest(
      (request) => isServerFn(request) && decodeURIComponent(request.url()).includes(board.id),
    )
    await edit.click()
    const load = await loading
    await expect(page.getByRole('cell', { name: DRAFT_PERSON })).toHaveCount(1)
    expect(await replay(page, load)).toEqual({ cache: PRIVATE, body: expect.stringContaining(DRAFT_PERSON) })

    await page.goto(`${board.path}/edit?panel=rules`)
    const doc = page.getByRole('dialog').getByLabel('규칙 문서')
    await waitForReact(doc)
    await doc.fill(`봉사 시험 규칙 ${Date.now()}`)
    const saving = page.waitForRequest((request) => request.method() === 'POST' && isServerFn(request))
    await page.getByRole('dialog').getByRole('button', { name: /저장/ }).first().click()
    const save = await saving
    await expect(successToast(page)).toBeVisible()
    clearTestRules()
    const before = ruleVersions(board.id)
    await replay(page, save)
    expect(ruleVersions(board.id), '편집자로 다시 보낸 저장').toBe(before + 1)
    clearTestRules()

    for (const role of ['anonymous', 'pending'] as const) {
      await become(page, role)
      const blocked = await replay(page, load)
      expect(blocked.cache, role).toBe(PRIVATE)
      expect(blocked.body, role).not.toContain(PERSON)
      await replay(page, save)
      expect(ruleVersions(board.id), role).toBe(before)
    }
  })
}

test('주보, 템플릿, 인쇄, 스타일 도우미는 관리자에게만 열린다', async ({ page }) => {
  const guarded = ['/bulletins/new', '/bulletins/templates']
  const pages = ['/b', '/bulletins', '/print/00000000-0000-0000-0000-000000000000']
  for (const role of ['anonymous', 'pending', 'editor'] as const) {
    await become(page, role)
    for (const path of [...pages, ...guarded]) {
      const { status, location } = await page.request
        .get(path, { maxRedirects: 0 })
        .then((response) => ({ status: response.status(), location: response.headers().location }))
      expect(status, `${role} ${path}`).toBe(307)
      const login = role === 'anonymous' && guarded.includes(path)
      expect(location, `${role} ${path}`).toMatch(login ? /\/login\?next=/ : /\/roster\/serving$/)
    }
    expect((await page.request.post('/api/bulletin-style', { data: {} })).status(), role).toBe(403)
  }

  await become(page, 'admin')
  for (const path of ['/bulletins', ...guarded]) {
    expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(200)
  }
  expect((await page.request.post('/api/bulletin-style', { data: {} })).status()).not.toBe(403)
})
