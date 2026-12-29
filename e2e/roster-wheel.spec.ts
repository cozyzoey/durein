import type { Page } from '@playwright/test'

import { addRoles, addWeeks, DESKTOP, expect, logInAs, resetBoards, test, waitForReact, week } from './helpers.ts'

let lastRole = ''

test.beforeEach(() => {
  resetBoards()
  lastRole = addRoles(30)
  addWeeks([{ date: week(24), status: 'published', person: '교인 3' }])
})

test.afterEach(resetBoards)

async function openTable(page: Page, path: string) {
  await page.goto(path)
  await waitForReact(page.getByRole('table'))
  const lastRow = page.locator('tbody tr').last()
  await expect(lastRow).toContainText(lastRole)
  return { scroller: page.locator('div:has(> table)'), lastName: lastRow.locator('th') }
}

async function pointAtTable(page: Page) {
  const box = await page.locator('div:has(> table)').boundingBox()
  const height = page.viewportSize()?.height ?? 0
  if (!box) throw new Error('표가 화면에 없다')
  const top = Math.max(box.y, 0)
  const bottom = Math.min(box.y + box.height, height)
  expect(bottom - top, '화면에 보이는 표의 높이').toBeGreaterThan(0)
  await page.mouse.move(box.x + box.width / 2, (top + bottom) / 2)
}

async function wheelUntil(page: Page, deltaX: number, deltaY: number, check: () => Promise<void>) {
  await expect(async () => {
    await page.mouse.wheel(deltaX, deltaY)
    await check()
  }).toPass({ timeout: 8_000, intervals: [100] })
}

test.describe('컴퓨터 1440x900', () => {
  test.use(DESKTOP)

  for (const [name, path] of [
    ['섬김표 읽기', '/roster/serving'],
    ['섬김표 편집', '/roster/serving/edit'],
    ['봉사표 읽기', '/roster/volunteer'],
    ['봉사표 편집', '/roster/volunteer/edit'],
  ]) {
    test(`${name}: 표 위에서 휠을 굴리면 끝까지 내려가고 날짜 줄과 역할 이름이 제자리에 남는다`, async ({ page }) => {
      await logInAs(page, { role: 'admin' })
      const { scroller, lastName } = await openTable(page, path)
      const head = page.locator('th[data-date]').first()
      await expect(lastName).not.toBeInViewport()
      const headTop = (await head.boundingBox())?.y ?? NaN

      await pointAtTable(page)
      await wheelUntil(page, 0, 400, () => expect(lastName).toBeInViewport({ ratio: 1, timeout: 100 }))
      expect(Math.abs(((await head.boundingBox())?.y ?? NaN) - headTop), '날짜 줄이 움직인 거리').toBeLessThanOrEqual(1)
      await expect(head).toBeInViewport()

      const nameLeft = (await lastName.boundingBox())?.x ?? NaN
      const lastDate = page.locator('th[data-date]').last()
      await expect(lastDate).not.toBeInViewport()
      await wheelUntil(page, 600, 0, async () => {
        const left = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)
        expect(left, '오른쪽에 남은 거리').toBeLessThanOrEqual(1)
      })
      await expect(lastDate).toBeInViewport()
      expect(
        Math.abs(((await lastName.boundingBox())?.x ?? NaN) - nameLeft),
        '역할 이름이 움직인 거리',
      ).toBeLessThanOrEqual(1)
      await expect(lastName).toBeInViewport({ ratio: 1 })
    })
  }
})

test.describe('낮은 컴퓨터 창 1024x600', () => {
  test.use({ ...DESKTOP, viewport: { width: 1024, height: 600 } })

  test('섬김표 편집: 표가 320px보다 낮아지지 않고 휠만으로 마지막 역할까지 보인다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    const { scroller, lastName } = await openTable(page, '/roster/serving/edit')
    await expect(lastName).not.toBeInViewport()
    const { height, inner } = await scroller.evaluate((el) => ({
      height: (el as HTMLElement).offsetHeight,
      inner: el.scrollHeight,
    }))
    expect(height, '표 높이').toBeGreaterThanOrEqual(320)
    expect(inner, '표 안의 내용 높이').toBeGreaterThan(height)

    await pointAtTable(page)
    await wheelUntil(page, 0, 300, () => expect(lastName).toBeInViewport({ ratio: 1, timeout: 100 }))
  })
})
