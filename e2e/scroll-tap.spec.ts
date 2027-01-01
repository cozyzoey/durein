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
  runSql,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const DIRECTIONS = [
  { name: '세로', by: { x: 0, y: -120 } },
  { name: '가로', by: { x: -120, y: 0 } },
  { name: '세로로 14px', by: { x: 0, y: -14 } },
  { name: '가로로 14px', by: { x: -14, y: 0 } },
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

async function expectScrollOnly(page: Page, target: Locator, toward = 1) {
  await waitForReact(target)
  for (const { name, by } of DIRECTIONS) {
    await drag(page, await center(target), { x: by.x, y: by.y * toward })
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
      await expectScrollOnly(page, trigger, -1)

      const point = await center(trigger)
      await page.touchscreen.tap(point.x, point.y)
      const menu = page.getByRole('menu')
      await expect(menu).toBeVisible()
      await menu.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)))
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

test.describe('휴대폰 390x844 저장과 다른 입력', () => {
  test.use(PHONE)

  test('활동 스위치와 팀장 정하기 위를 밀면 저장하지 않는다', async ({ page }) => {
    const saved = () =>
      runSql(
        `select md5(concat(
          (select json_agg(p order by p.id) from public.people p),
          (select json_agg(m order by m.unit_id, m.person_id) from public.unit_members m)));`,
      )
    const before = saved()
    await logInAs(page, { role: 'admin' })
    await page.goto('/people')
    const active = page.getByRole('switch', { name: /활동$/ }).nth(2)
    await expectScrollOnly(page, active)
    await expect(active).toBeChecked()
    await page.goto('/people/units')
    await expectScrollOnly(page, page.getByRole('button', { name: /팀장 정하기$/ }).first())
    expect(saved(), '저장된 사람과 팀').toBe(before)
  })

  test('손을 멈췄다 뗀 화면은 바로 눌러도 한 번에 열린다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto('/people')
    const trigger = page.getByRole('button', { name: /소속 더하기$/ }).nth(3)
    await waitForReact(trigger)
    const from = await center(trigger)
    const client = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: from.x, y }] })
    await send('touchStart', from.y)
    for (let step = 1; step <= 8; step++) await send('touchMove', from.y - step * 10)
    await page.waitForTimeout(330)
    const box = await trigger.boundingBox()
    if (!box) throw new Error('누를 것이 화면에 없다')
    await send('touchEnd')
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByRole('menu')).toBeVisible()
  })

  test('표를 민 직후에도 마우스와 키보드로 칸이 열린다', async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto('/roster/serving/edit')
    const cell = page.locator('td button').nth(20)
    await waitForReact(cell)
    const dialog = page.getByRole('dialog')
    for (const open of [
      (point: { x: number; y: number }) => page.mouse.click(point.x, point.y),
      () => page.keyboard.press('Enter'),
    ]) {
      const from = await center(cell)
      await cell.evaluate((element) => (element as HTMLElement).focus({ preventScroll: true }))
      await drag(page, from, { x: 0, y: -14 })
      await open(from)
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
    }
  })
})

for (const { name, use } of [
  { name: '휴대폰 390x844', use: PHONE },
  { name: '터치 컴퓨터 1440x900', use: { ...DESKTOP, hasTouch: true } },
]) {
  test.describe(`관성 멈추기 ${name}`, () => {
    test.use(use)

    test('관성으로 움직이는 표를 멈추면 칸이 열리지 않고, 다음 마우스와 키보드 입력은 한 번에 연다', async ({
      page,
    }) => {
      await logInAs(page, { role: 'admin' })
      await page.goto('/roster/serving/edit')
      const cell = page.locator('td button').nth(3)
      const dialog = page.getByRole('dialog')
      await waitForReact(cell)
      const scroller = page.locator('div:has(> table)')
      const left = () => scroller.evaluate((element) => element.scrollLeft)
      for (const [input, wait] of [
        ['마우스', 60],
        ['키보드', 60],
        ['마우스', 0],
        ['키보드', 0],
      ] as const) {
        await scroller.evaluate((element) => element.scrollTo({ left: 0 }))
        const from = await center(cell)
        await cell.evaluate((element) => (element as HTMLElement).focus({ preventScroll: true }))
        await scroller.evaluate((element) => {
          const seen = { atEnd: NaN, atStop: NaN }
          Object.assign(window, { seen })
          element.addEventListener('touchend', () => (seen.atEnd = element.scrollLeft), { once: true })
        })
        await drag(page, from, { x: -100, y: 0 })
        await scroller.evaluate((element) => {
          const { seen } = window as unknown as { seen: { atStop: number } }
          element.addEventListener('touchstart', () => (seen.atStop = element.scrollLeft), { once: true })
        })
        if (wait) await page.waitForTimeout(wait)
        await page.touchscreen.tap(from.x, from.y)
        const seen = await page.evaluate(() => (window as unknown as { seen: { atEnd: number; atStop: number } }).seen)
        if (wait) expect(seen.atStop, '손을 뗀 뒤 관성으로 더 움직인 자리').toBeGreaterThan(seen.atEnd)
        const stopped = await left()
        await page.waitForTimeout(700)
        expect(await left(), '멈춘 자리').toBe(stopped)
        await expect(dialog).toHaveCount(0)

        if (input === '마우스') await page.mouse.click(from.x, from.y)
        else await page.keyboard.press('Enter')
        await expect(dialog, `${input} 첫 입력`).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
      }
    })
  })
}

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
    await expect.poll(async () => (await seen()).clicks).toBeGreaterThan(0)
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
