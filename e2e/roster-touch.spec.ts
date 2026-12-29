import type { Page } from '@playwright/test'

import {
  addRoles,
  addWeeks,
  expect,
  logInAs,
  PHONE,
  readJson,
  resetBoards,
  test,
  waitForReact,
  week,
} from './helpers.ts'

test.use(PHONE)

test.beforeEach(() => {
  resetBoards()
  addRoles(30)
  addWeeks([{ date: week(52), status: 'published', person: '교인 3' }])
})

test.afterEach(resetBoards)

for (const board of ['serving', 'volunteer']) {
  test(`${board} 읽기에서 표 위에 휠을 굴리면 마지막 역할까지 보이고 날짜 줄이 남는다`, async ({ page }) => {
    await page.goto(`/roster/${board}`)
    await waitForReact(page.getByRole('table'))
    const menuTop = (await page.getByRole('navigation').last().boundingBox())?.y ?? NaN
    await page.mouse.move(300, 500)
    await expect(async () => {
      await page.mouse.wheel(0, 400)
      const box = await page.locator('tbody tr').last().boundingBox()
      expect((box?.y ?? NaN) + (box?.height ?? NaN), '마지막 줄의 아래').toBeLessThanOrEqual(menuTop)
    }).toPass({ timeout: 10_000, intervals: [100] })
    await expect(page.locator('th[data-date]').first()).toBeInViewport({ ratio: 1 })
  })
}

async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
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

function measure(page: Page) {
  return page.locator('div:has(> table)').evaluate((scroller) => {
    const corner = scroller.querySelector('thead th')?.getBoundingClientRect()
    const name = scroller.querySelector('tbody th')?.getBoundingClientRect()
    const heads = [...scroller.querySelectorAll('th[data-date]')]
    const firstShown = heads.find((head) => head.getBoundingClientRect().right > (corner?.right ?? 0) + 1)
    return {
      top: scroller.scrollTop,
      left: scroller.scrollLeft,
      headTop: heads[0].getBoundingClientRect().top,
      nameLeft: name?.left ?? NaN,
      year: firstShown?.getAttribute('data-date')?.slice(0, 4),
    }
  })
}

async function dragTableBothWays(page: Page) {
  const table = page.getByRole('table')
  await waitForReact(table)
  await page.locator('div:has(> table)').evaluate((scroller) => scroller.scrollIntoView({ block: 'end' }))
  const before = await measure(page)
  const start = { x: 300, y: 600 }

  await drag(page, start, { x: 0, y: -250 })
  await expect.poll(async () => (await measure(page)).top).toBeGreaterThan(before.top + 100)
  const down = await measure(page)
  expect(Math.abs(down.headTop - before.headTop), '날짜 줄이 움직인 거리').toBeLessThanOrEqual(1)

  await drag(page, start, { x: -200, y: 0 })
  await expect.poll(async () => (await measure(page)).left).toBeGreaterThan(before.left + 80)
  const right = await measure(page)
  expect(Math.abs(right.nameLeft - before.nameLeft), '역할 이름이 움직인 거리').toBeLessThanOrEqual(1)
}

for (const board of ['serving', 'volunteer']) {
  test(`${board} 편집을 표 위에서만 움직여도 마지막 역할까지 보이고 날짜 줄이 남는다`, async ({ page }) => {
    await logInAs(page, { role: 'admin' })
    await page.goto(`/roster/${board}/edit`)
    await waitForReact(page.getByRole('table'))
    const lastRow = page.locator('tbody tr').last()
    const head = page.locator('th[data-date]').first()
    const menuTop = (await page.getByRole('navigation').last().boundingBox())?.y ?? NaN
    async function expectLastRowClear() {
      const box = await lastRow.boundingBox()
      expect((box?.y ?? NaN) + (box?.height ?? NaN), '마지막 줄의 아래').toBeLessThanOrEqual(menuTop)
      await expect(head).toBeInViewport({ ratio: 1, timeout: 100 })
    }

    await expect(async () => {
      await drag(page, { x: 300, y: 650 }, { x: 0, y: -250 })
      await expectLastRowClear()
    }).toPass({ timeout: 15_000, intervals: [100] })

    await page.reload()
    await waitForReact(page.getByRole('table'))
    await page.mouse.move(300, 600)
    await expect(async () => {
      await page.mouse.wheel(0, 400)
      await expectLastRowClear()
    }).toPass({ timeout: 10_000, intervals: [100] })
  })
}

test('섬김표 편집을 손가락으로 밀면 표가 움직이고 날짜 줄과 역할 이름이 남는다', async ({ page }) => {
  await logInAs(page, { role: 'admin' })
  await page.goto('/roster/serving/edit')
  await dragTableBothWays(page)
})

test('섬김표 읽기를 손가락으로 밀면 표가 움직이고, 제목 연도와 내 것만이 위치를 따른다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('durein:my-name', '교인 7'))
  await page.goto('/roster/serving')
  await dragTableBothWays(page)

  const title = page.getByRole('heading', { level: 1 })
  await page.locator('div:has(> table)').evaluate((scroller) => scroller.scrollTo({ left: scroller.scrollWidth }))
  await expect.poll(async () => (await title.textContent())?.includes(`${(await measure(page)).year}년`)).toBe(true)

  const mine = readJson(`select 1 from public.duty_assignments where value = '교인 7'`)
  expect(mine.length, '교인 7의 배정').toBeGreaterThan(0)
  await page.getByRole('button', { name: '내 것만', exact: true }).click()
  await expect.poll(async () => (await measure(page)).left).toBe(0)
  expect((await measure(page)).top).toBe(0)
})
