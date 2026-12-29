import {
  addMyDutyThisWeek,
  expect,
  logInAs,
  myDates,
  resetBoards,
  shownDates,
  showOnlyMine,
  SIZES,
  test,
} from './helpers.ts'

const SAVED_NAME = '교인 7 집사'
const PERSON = '교인 7'

test.beforeEach(resetBoards)
test.afterEach(resetBoards)

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    test('직분까지 저장해 둔 계정이 섬김표, 봉사표, 주보에서 자기 이름으로 찾아진다', async ({ page }) => {
      const duty = addMyDutyThisWeek(PERSON)
      await logInAs(page, { role: 'admin', displayName: SAVED_NAME })

      for (const board of ['serving', 'volunteer'] as const) {
        await page.goto(`/roster/${board}`)
        const all = await shownDates(page)
        const mine = myDates(board, PERSON)
        expect(mine.length, '내 주').toBeGreaterThan(0)
        expect(mine.length, '내 주가 아닌 주도 있다').toBeLessThan(all.length)
        await showOnlyMine(page)
        await expect.poll(() => shownDates(page)).toEqual(mine)
      }

      await page.goto('/b')
      await expect(page).toHaveURL(/\/bulletins\/\d{4}-\d{2}-\d{2}/)
      const card = page
        .getByRole('link')
        .filter({ hasText: `${PERSON}님, ` })
        .filter({ hasText: '섬김' })
      await expect(card).toBeVisible()
      await expect(card).toContainText(duty)

      await page.goto('/more')
      await expect(page.getByText(`${PERSON}님`, { exact: true })).toBeVisible()

      await page.goto('/me')
      await expect(page.getByLabel('표시 이름')).toHaveValue(SAVED_NAME)
      const main = page.getByRole('main')
      await expect(main).toContainText('예: 홍길동')
      await expect(main).not.toContainText('홍길동 집사')
    })

    test('로그인하지 않고 직분까지 적어도 내 것만에 그 사람의 주만 나온다', async ({ page }) => {
      await page.goto('/roster/serving')
      await showOnlyMine(page, SAVED_NAME)
      await expect.poll(() => shownDates(page)).toEqual(myDates('serving', PERSON))
    })
  })
}
