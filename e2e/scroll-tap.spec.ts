import type { Locator, Page } from '@playwright/test'

import {
  addRoles,
  dateHeader,
  DESKTOP,
  drag,
  expect,
  logInAs,
  PHONE,
  readJson,
  resetBoards,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const DIRECTIONS = [
  { name: '세로', by: { x: 0, y: -120 } },
  { name: '가로', by: { x: -120, y: 0 } },
  { name: '조금', by: { x: 0, y: -20 } },
]

test.beforeEach(() => {
  resetBoards()
  addRoles(30)
})

test.afterEach(resetBoards)

async function center(target: Locator) {
  await target.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'center' }))
  const box = await target.boundingBox()
  if (!box) throw new Error('누를 것이 화면에 없다')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function waitUntilStill(target: Locator) {
  await target.evaluate(async (element) => {
    const scroller = element.closest('div:has(> table)')
    let last = NaN
    let stillFrames = 0
    while (stillFrames < 10) {
      await new Promise(requestAnimationFrame)
      const { x, y } = element.getBoundingClientRect()
      const position = x + y + (scroller?.scrollTop ?? 0) * 2
      stillFrames = position === last ? stillFrames + 1 : 0
      last = position
    }
  })
}

async function expectScrollOnly(page: Page, target: Locator) {
  await waitForReact(target)
  for (const { name, by } of DIRECTIONS) {
    await drag(page, await center(target), by)
    await page.waitForTimeout(300)
    await expect(page.locator('[role=menu], [role=dialog]'), `${name}로 민 뒤 열린 것`).toHaveCount(0)
    await waitUntilStill(target)
  }
}

test.describe('휴대폰 390x844', () => {
  test.use(PHONE)

  for (const board of ['serving', 'volunteer']) {
    test(`${board} 편집에서 날짜 위를 밀면 메뉴가 열리지 않고, 짧게 누르면 한 번에 열리고 닫힌다`, async ({ page }) => {
      await logInAs(page, { role: 'admin' })
      await page.goto(`/roster/${board}/edit`)
      const trigger = dateHeader(page, week(1)).getByRole('button')
      await expectScrollOnly(page, trigger)

      const point = await center(trigger)
      await page.touchscreen.tap(point.x, point.y)
      await expect(page.getByRole('menu')).toBeVisible()
      await page.touchscreen.tap(point.x, point.y)
      await expect(page.getByRole('menu')).toHaveCount(0)
    })
  }

  test('구성원의 소속 더하기 위를 밀면 메뉴가 열리지 않는다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto('/people')
    const trigger = page.getByRole('button', { name: /소속 더하기$/ }).nth(3)
    await expectScrollOnly(page, trigger)
    await trigger.tap()
    await expect(page.getByRole('menu')).toBeVisible()
  })

  test('섬김표 칸 위를 민 뒤 브라우저가 click을 보내도 칸이 열리지 않는다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto('/roster/serving/edit')
    const cell = page.locator('td button').nth(20)
    await waitForReact(cell)
    await cell.evaluate((element) =>
      element.addEventListener('touchend', () => setTimeout(() => (element as HTMLElement).click()), { once: true }),
    )
    await drag(page, await center(cell), { x: 0, y: -30 })
    await page.waitForTimeout(300)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await waitUntilStill(cell)
    await cell.tap()
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})

test.describe('터치 태블릿 820x1180', () => {
  test.use({ viewport: { width: 820, height: 1180 } })

  test('주보 편집에서 관성으로 움직이는 화면을 손가락으로 멈춰도 아무것도 눌리지 않는다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    const [{ date }] = readJson<{ date: string }>('select date from public.bulletins order by date limit 1')
    await page.goto(`/bulletins/${date}/edit`)
    const form = page.getByRole('main', { name: '입력' })
    await waitForReact(form)
    await form.evaluate((main) => {
      const seen = { clicks: 0, scrolledAt: 0, gap: Infinity }
      Object.assign(window, { seen })
      main.addEventListener('scroll', () => (seen.scrolledAt = performance.now()))
      main.addEventListener('touchstart', () => (seen.gap = performance.now() - seen.scrolledAt))
      main.addEventListener('click', () => seen.clicks++)
    })
    const seen = () => page.evaluate(() => (window as unknown as { seen: { clicks: number; gap: number } }).seen)

    await expect(async () => {
      await form.evaluate((main) => main.scrollTo({ top: 0 }))
      await drag(page, { x: 400, y: 900 }, { x: 0, y: -500 })
      await page.waitForTimeout(60)
      await page.touchscreen.tap(400, 700)
      expect((await seen()).gap, '손을 댄 때와 마지막 스크롤의 간격').toBeLessThan(50)
    }).toPass({ timeout: 20_000 })
    await page.waitForTimeout(300)
    const { clicks } = await seen()
    expect(clicks, '화면을 멈춘 손가락이 만든 click').toBe(0)

    await page.touchscreen.tap(400, 700)
    await expect.poll(async () => (await seen()).clicks).toBe(1)
  })
})

test.describe('컴퓨터 1440x900', () => {
  test.use(DESKTOP)

  test('날짜 메뉴는 마우스로 누르는 순간 열리고 키보드로도 열린다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto('/roster/serving/edit')
    const trigger = dateHeader(page, week(1)).getByRole('button')
    await waitForReact(trigger)
    await trigger.hover()
    await page.mouse.down()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.mouse.up()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await trigger.press('Enter')
    await expect(page.getByRole('menu')).toBeVisible()
  })
})
