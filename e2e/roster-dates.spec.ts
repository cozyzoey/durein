import type { Page } from '@playwright/test'

import {
  addWeeks,
  dateHeader,
  DESKTOP,
  errorToast,
  expect,
  expectEasyToTap,
  firstRoleCell,
  logInAs,
  pressTool,
  resetBoards,
  savedDates,
  shortDate,
  SIZES,
  startClearingWeek,
  successToast,
  test,
  waitForReact,
  waitingForLock,
  week,
} from './helpers.ts'

const EDIT = '/roster/serving/edit'

test.beforeEach(resetBoards)
test.afterEach(resetBoards)

async function openEdit(page: Page) {
  await logInAs(page, { role: 'admin' })
  await page.goto(EDIT)
  await waitForReact(page.getByRole('table'))
}

async function hideDate(page: Page, date: string) {
  await dateHeader(page, date).getByRole('button').click()
  await page.getByRole('menuitem', { name: '이 열 숨기기' }).click()
  await expect(page.getByText(`${shortDate(date)} 열을 숨겼어요`)).toBeVisible()
  await expect(dateHeader(page, date)).toHaveCount(0)
}

function moreButton(page: Page) {
  return page.getByRole('button', { name: '더보기' })
}

function hiddenItem(page: Page, date: string) {
  const day = new RegExp(`(^|\\D)${shortDate(date)}(\\D|$)`)
  return page.getByRole('menuitem', { name: day }).or(page.getByRole('dialog').getByRole('button', { name: day }))
}

test('공개하는 순간 다른 연결이 배정을 지우고 있으면 끝나기를 기다렸다가 공개하지 않는다', async ({ page }) => {
  const [first, last] = [week(14), week(16)]
  addWeeks([
    { date: first, status: 'draft', person: '교인 3' },
    { date: last, status: 'draft', person: '교인 4' },
  ])
  const before = savedDates()
  await openEdit(page)
  await pressTool(page, '배정한 주 모두 공개 (2주)')
  const commit = await startClearingWeek(first)
  await page.getByRole('alertdialog').getByRole('button', { name: '공개', exact: true }).click()
  await expect.poll(waitingForLock, { message: '공개 요청이 지우기를 기다린다' }).toBe(1)
  await commit()

  await expect(errorToast(page)).toContainText('공개하지 않았어요')
  await expect(successToast(page)).toHaveCount(0)
  expect(savedDates()).toEqual(before)
})

for (const { name, use } of SIZES) {
  test.describe(name, () => {
    test.use(use)

    test('배정한 주를 모두 공개하고 알림에서 되돌리면 그 주만 바뀐다', async ({ page }) => {
      const [first, empty, last] = [week(14), week(15), week(16)]
      addWeeks([
        { date: first, status: 'draft', person: '교인 3' },
        { date: empty, status: 'draft' },
        { date: last, status: 'draft', person: '교인 4' },
        { date: week(17), status: 'published', person: '교인 5' },
      ])
      const before = savedDates()
      const published = before.map((row) =>
        [first, last].includes(row.date) ? { ...row, status: 'published', published: true } : row,
      )
      await openEdit(page)

      await pressTool(page, '배정한 주 모두 공개 (2주)')
      const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
      await expect(dialog).toContainText(shortDate(first))
      await expect(dialog).toContainText(shortDate(last))
      expect(savedDates(), '확인하기 전').toEqual(before)
      await dialog.getByRole('button', { name: /공개/ }).click()

      const undo = successToast(page).getByRole('button', { name: '되돌리기' })
      await expect(undo).toBeVisible()
      await expect(dateHeader(page, first)).not.toContainText('공개 전')
      await expect(dateHeader(page, last)).not.toContainText('공개 전')
      await expect(dateHeader(page, empty)).toContainText('공개 전')
      expect(savedDates(), '공개한 뒤').toEqual(published)
      await expectEasyToTap(undo)

      if (use === DESKTOP) await page.waitForTimeout(5_000)
      await undo.click()
      await expect(dateHeader(page, first)).toContainText('공개 전')
      await expect(dateHeader(page, last)).toContainText('공개 전')
      expect(savedDates(), '되돌린 뒤').toEqual(before)
    })

    test('숨긴 날짜 열을 알림에서 되돌리면 이름, 공개 상태, 담당자가 그대로 돌아온다', async ({ page }) => {
      const date = week(14)
      addWeeks([{ date, status: 'published', label: '야외예배', person: '교인 3' }])
      const before = savedDates()
      await openEdit(page)

      await hideDate(page, date)
      expect(savedDates().find((row) => row.date === date)?.skip).toBe(true)
      await successToast(page).getByRole('button', { name: '되돌리기' }).click()

      await expect(dateHeader(page, date)).toContainText('야외예배')
      await expect(dateHeader(page, date)).not.toContainText('공개 전')
      await expect(await firstRoleCell(page, date)).toHaveText('교인 3')
      expect(savedDates()).toEqual(before)
    })

    test('새로고침한 뒤에도 숨긴 날짜 목록과 특별 날짜 열로 하나씩 되살린다', async ({ page }) => {
      const [first, second] = [week(14), week(15)]
      addWeeks([
        { date: first, status: 'published', label: '야외예배', person: '교인 3' },
        { date: second, status: 'published', label: '전도주일', person: '교인 4' },
      ])
      const before = savedDates()
      await openEdit(page)
      await hideDate(page, first)
      await hideDate(page, second)
      await page.reload()

      const list = use === DESKTOP ? page.getByRole('button', { name: '숨긴 날짜 (2)' }) : moreButton(page)
      await waitForReact(list)
      await expectEasyToTap(list)
      await list.click()
      await expect(page.getByText('숨긴 날짜 (2)').filter({ visible: true })).toBeVisible()
      await expect(hiddenItem(page, second)).toBeVisible()
      await expectEasyToTap(hiddenItem(page, first))
      await hiddenItem(page, first).click()

      await expect(successToast(page)).toBeVisible()
      await expect(dateHeader(page, first)).toContainText('야외예배')
      await expect(await firstRoleCell(page, first)).toHaveText('교인 3')
      await expect(dateHeader(page, second)).toHaveCount(0)
      if (use !== DESKTOP) await moreButton(page).click()
      await expect(page.getByText('숨긴 날짜 (1)').filter({ visible: true })).toBeVisible()
      expect(savedDates()).toEqual(before.map((row) => (row.date === second ? { ...row, skip: true } : row)))

      await page.keyboard.press('Escape')
      await pressTool(page, '특별 날짜 열')
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('날짜').fill(second)
      await dialog.getByLabel('이름').fill('전도주일')
      await dialog.getByRole('button', { name: '추가', exact: true }).click()
      await expect(dateHeader(page, second)).toContainText('전도주일')
      await expect(await firstRoleCell(page, second)).toHaveText('교인 4')
      if (use !== DESKTOP) await moreButton(page).click()
      await expect(page.getByText(/^숨긴 날짜/)).toHaveCount(0)
      expect(savedDates()).toEqual(before)
    })
  })
}
