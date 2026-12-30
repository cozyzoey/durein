import type { Page } from '@playwright/test'

import {
  addWeeks,
  dateHeader,
  expect,
  firstRoleCell,
  logInAs,
  PHONE,
  resetBoards,
  SIZES,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const SEEN = week(4)
const SEEN_NEXT = week(6)
const LATER = Array.from({ length: 11 }, (_, index) => week(14 + index))

test.beforeEach(() => {
  resetBoards()
  addWeeks(LATER.map((date) => ({ date, status: 'published' as const, person: '교인 3' })))
})

test.afterEach(resetBoards)

function toggle(page: Page, name: '편집' | '완료') {
  return page.locator('main header').getByRole('button', { name, exact: true })
}

function gapFromLeft(page: Page, date: string) {
  return dateHeader(page, date).evaluate((head) => {
    const corner = head.parentElement?.querySelector('th')
    return Math.abs(head.getBoundingClientRect().left - (corner?.getBoundingClientRect().right ?? NaN))
  })
}

async function scrollTo(page: Page, date: string) {
  await dateHeader(page, date).evaluate((head) => {
    const corner = head.parentElement?.querySelector('th')
    const moved = head.getBoundingClientRect().left - (corner?.getBoundingClientRect().right ?? NaN)
    head.closest('table')?.parentElement?.scrollBy({ left: moved, behavior: 'instant' })
  })
  await expect.poll(() => gapFromLeft(page, date)).toBeLessThanOrEqual(1)
}

async function slowDown(page: Page) {
  await page.route('**/_serverFn/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    await route.continue()
  })
}

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    for (const board of ['serving', 'volunteer']) {
      test(`${board} 편집과 완료로 오가도 보던 날짜가 왼쪽에 남는다`, async ({ page }) => {
        await logInAs(page, { role: 'admin' })
        await page.goto(`/roster/${board}`)
        await waitForReact(page.getByRole('table'))
        await scrollTo(page, SEEN)

        await toggle(page, '편집').click()
        await expect(toggle(page, '완료')).toBeVisible()
        await expect.poll(() => gapFromLeft(page, SEEN)).toBeLessThanOrEqual(1)

        await scrollTo(page, SEEN_NEXT)
        await page.waitForTimeout(500)
        await toggle(page, '완료').click()
        await expect(toggle(page, '편집')).toBeVisible()
        await expect.poll(() => gapFromLeft(page, SEEN_NEXT)).toBeLessThanOrEqual(1)
      })
    }

    test('응답이 빨라도 같은 자리를 연달아 두 번 누르면 편집 화면에 머문다', async ({ page }) => {
      await logInAs(page, { role: 'admin' })
      await page.goto('/roster/serving')
      await waitForReact(toggle(page, '편집'))
      const box = await toggle(page, '편집').boundingBox()
      const center = { x: (box?.x ?? NaN) + (box?.width ?? NaN) / 2, y: (box?.y ?? NaN) + (box?.height ?? NaN) / 2 }
      await page.mouse.dblclick(center.x, center.y, { delay: 100 })
      await expect(toggle(page, '완료')).toBeVisible()
      await page.waitForTimeout(1_000)
      await expect(toggle(page, '완료')).toBeVisible()
      expect(await toggle(page, '완료').boundingBox()).toEqual(box)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })

    test('응답이 느려도 누르는 즉시 진행 표시가 나오고, 두 번 눌러도 한 번만 옮겨 간다', async ({ page }) => {
      await logInAs(page, { role: 'admin' })
      await page.goto('/roster/serving')
      await waitForReact(toggle(page, '편집'))
      await slowDown(page)
      const start = await page.evaluate(() => history.length)

      await toggle(page, '편집').dblclick({ force: true })
      await expect(toggle(page, '편집')).toHaveAttribute('aria-busy', 'true', { timeout: 1_000 })
      await expect(toggle(page, '완료')).toBeVisible()
      expect(await page.evaluate(() => history.length)).toBe(start + 1)
    })

    test('칸을 고치고 완료를 누르면 진행 표시가 나온 뒤 옛 값 없이 새 값이 보인다', async ({ page }) => {
      await logInAs(page, { role: 'admin' })
      await page.goto('/roster/serving')
      await waitForReact(toggle(page, '편집'))
      await toggle(page, '편집').click()
      await expect(toggle(page, '완료')).toBeVisible()
      const person = `새 담당자 ${name}`
      await (await firstRoleCell(page, week(14))).getByRole('button').click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('담당', { exact: true }).fill(person)
      await dialog.getByRole('button', { name: '저장', exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await expect(page.getByRole('cell', { name: person })).toHaveCount(1)
      await slowDown(page)

      await toggle(page, '완료').click()
      await expect(toggle(page, '완료')).toHaveAttribute('aria-busy', 'true', { timeout: 1_000 })
      await expect(toggle(page, '편집')).toBeVisible()
      expect(await page.getByRole('cell', { name: person }).count()).toBe(1)
    })

    test('편집 주소로 바로 들어와 완료를 눌러도 즉시 진행 표시가 나온다', async ({ page }) => {
      await logInAs(page, { role: 'admin' })
      await page.goto('/roster/serving/edit')
      await waitForReact(toggle(page, '완료'))
      await slowDown(page)

      await toggle(page, '완료').click()
      await expect(toggle(page, '완료')).toHaveAttribute('aria-busy', 'true', { timeout: 1_000 })
      await expect(toggle(page, '편집')).toBeVisible()
    })
  })
}

test.describe('휴대폰', () => {
  test.use(PHONE)

  test('공개 전 주를 보다가 완료를 누르면 가장 가까운 공개한 주가 보인다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto('/roster/serving/edit')
    await waitForReact(page.getByRole('table'))
    await dateHeader(page, week(26)).evaluate((head) => {
      head.closest('table')?.parentElement?.scrollBy({ left: 10_000, behavior: 'instant' })
    })
    await expect(dateHeader(page, week(26))).toBeInViewport({ ratio: 0.9 })
    await toggle(page, '완료').click()
    await expect(toggle(page, '편집')).toBeVisible()
    await expect(dateHeader(page, week(26))).toHaveCount(0)
    await expect(dateHeader(page, week(24))).toBeInViewport({ ratio: 0.9 })
  })

  test('편집 기간 26주를 넘은 날짜를 보다가 편집을 눌러도 그 날짜가 왼쪽에 남는다', async ({ page }) => {
    const [seen, ...after] = [30, 31, 32, 33, 34].map(week)
    addWeeks([seen, ...after].map((date) => ({ date, status: 'published' as const, person: '교인 3' })))
    await logInAs(page, { role: 'admin' })
    await page.goto('/roster/serving')
    await waitForReact(toggle(page, '편집'))
    await scrollTo(page, seen)
    await toggle(page, '편집').click()
    await expect(toggle(page, '완료')).toBeVisible()
    await expect.poll(() => gapFromLeft(page, seen)).toBeLessThanOrEqual(1)
  })

  test('26주 뒤의 마지막 배정을 비워도 그 날짜 열이 남아 다시 넣을 수 있다', async ({ page }) => {
    const last = week(30)
    addWeeks([{ date: last, status: 'published', person: '교인 3' }])
    await logInAs(page, { role: 'admin' })
    await page.goto('/roster/serving/edit')
    await waitForReact(page.getByRole('table'))
    const cell = (await firstRoleCell(page, last)).getByRole('button')
    await cell.click()
    await page.getByRole('dialog').getByRole('button', { name: '칸 비우기' }).click()
    await expect(cell).toHaveText('')
    await page.reload()
    await expect(dateHeader(page, last)).toHaveCount(1)
    await waitForReact(cell)
    await cell.click()
    await page.getByRole('dialog').getByLabel('담당', { exact: true }).fill('교인 4')
    await page.getByRole('dialog').getByRole('button', { name: '저장', exact: true }).click()
    await expect(cell).toHaveText('교인 4')
  })

  test('키보드로 편집을 누르면 초점이 완료에, 완료를 누르면 편집에 있다', async ({ page }) => {
    await logInAs(page, { role: 'editor' })
    await page.goto('/roster/serving')
    await waitForReact(toggle(page, '편집'))
    await toggle(page, '편집').focus()
    await page.keyboard.press('Enter')
    await expect(toggle(page, '완료')).toBeFocused()
    await page.keyboard.press('Space')
    await expect(toggle(page, '편집')).toBeFocused()
  })

  test('승인 대기 계정에는 편집 버튼이 보이지 않는다', async ({ page }) => {
    await logInAs(page, { role: 'pending' })
    await page.goto('/roster/serving')
    await waitForReact(page.getByRole('button', { name: '내 것만' }))
    await expect(toggle(page, '편집')).toHaveCount(0)
  })
})
