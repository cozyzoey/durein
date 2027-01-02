import type { Page } from '@playwright/test'

import { expect, logInAs, myDates, resetBoards, shownDates, showOnlyMine, SIZES, test } from './helpers.ts'

const PERSON = '교인 7'

function blueCells(page: Page) {
  return page.locator('td .bg-highlight').allTextContents()
}

test.beforeEach(resetBoards)
test.afterEach(resetBoards)

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    for (const account of [true, false]) {
      test(`${account ? '로그인하고' : '로그인하지 않고'} 내 것만을 켜거나 끄고 새로고침해도 그대로다`, async ({
        page,
      }) => {
        if (account) await logInAs(page, { role: 'editor', displayName: PERSON })
        else await page.addInitScript((person) => localStorage.setItem('durein:my-name', person), PERSON)
        const errors: string[] = []
        page.on('pageerror', (error) => errors.push(error.message))
        page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
        const button = page.getByRole('button', { name: '내 것만', exact: true })

        for (const board of ['serving', 'volunteer'] as const) {
          await page.goto(`/roster/${board}`)
          const all = await shownDates(page)
          const mine = myDates(board, PERSON)
          expect(mine.length, '내 주가 아닌 주도 있다').toBeLessThan(all.length)
          await showOnlyMine(page)
          await expect.poll(() => shownDates(page)).toEqual(mine)
          const blue = await blueCells(page)
          expect(blue.length, '파란 칸').toBeGreaterThan(0)

          await page.reload()
          await expect(page.getByRole('table')).toBeVisible()
          await expect(button).toHaveAttribute('aria-pressed', 'true')
          expect(await shownDates(page)).toEqual(mine)
          expect(await blueCells(page)).toEqual(blue)

          await button.click()
          await expect.poll(() => shownDates(page)).toEqual(all)
          await page.reload()
          await expect(page.getByRole('table')).toBeVisible()
          await expect(button).toHaveAttribute('aria-pressed', 'false')
          expect(await shownDates(page)).toEqual(all)
          await expect.poll(() => blueCells(page)).toEqual(blue)
        }
        expect(errors, '콘솔 오류').toEqual([])
      })
    }
  })
}

test('내 것만을 켜고 새로고침하면 이름을 찾는 동안 전체 표를 보여 주지 않는다', async ({ page }) => {
  await page.addInitScript((person) => localStorage.setItem('durein:my-name', person), PERSON)
  await page.goto('/roster/volunteer')
  await showOnlyMine(page)

  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/_serverFn/, async (route) => {
    await held
    await route.continue()
  })
  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: '내 이름을 찾고 있어요.' })).toBeVisible()
  await expect(page.getByRole('button', { name: '내 것만', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('table')).toHaveCount(0)

  release()
  await expect(page.getByRole('table')).toBeVisible()
  expect(await shownDates(page)).toEqual(myDates('volunteer', PERSON))
})

test('내 팀을 불러오지 못하면 이름이 없다고 하지 않고 다시 시도하게 한다', async ({ page }) => {
  await page.addInitScript((person) => localStorage.setItem('durein:my-name', person), PERSON)
  await page.route(/_serverFn/, (route) => route.abort())
  await page.goto('/roster/volunteer?mine=true')
  const retry = page.getByRole('button', { name: '다시 시도' })
  await expect(retry).toBeVisible()
  await expect(page.getByText('보이는 주에 내 이름이 없어요.')).toHaveCount(0)

  await page.unroute(/_serverFn/)
  await retry.click()
  await expect.poll(() => shownDates(page)).toEqual(myDates('volunteer', PERSON))
})
