import { expect, logInAs, myDates, resetBoards, shownDates, showOnlyMine, SIZES, test } from './helpers.ts'

const PERSON = '교인 7'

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
        const button = page.getByRole('button', { name: '내 것만', exact: true })

        for (const board of ['serving', 'volunteer'] as const) {
          await page.goto(`/roster/${board}`)
          const all = await shownDates(page)
          const mine = myDates(board, PERSON)
          expect(mine.length, '내 주가 아닌 주도 있다').toBeLessThan(all.length)
          await showOnlyMine(page)
          await expect.poll(() => shownDates(page)).toEqual(mine)

          await page.reload()
          await expect(page.getByRole('table')).toBeVisible()
          await expect(button).toHaveAttribute('aria-pressed', 'true')
          expect(await shownDates(page)).toEqual(mine)

          await button.click()
          await expect.poll(() => shownDates(page)).toEqual(all)
          await page.reload()
          await expect(page.getByRole('table')).toBeVisible()
          await expect(button).toHaveAttribute('aria-pressed', 'false')
          expect(await shownDates(page)).toEqual(all)
        }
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
