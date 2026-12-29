import type { Page } from '@playwright/test'

import {
  addWeeks,
  clearWeek,
  dateHeader,
  DESKTOP,
  errorToast,
  expect,
  expectEasyToTap,
  firstRoleCell,
  logInAs,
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

const PUBLISH_API = '**/rest/v1/rpc/publish_filled_dates'

async function askToPublishTwoWeeks(page: Page) {
  const [first, last] = [week(14), week(16)]
  addWeeks([
    { date: first, status: 'draft', person: '교인 3' },
    { date: last, status: 'draft', person: '교인 4' },
  ])
  await openEdit(page)
  await page.getByRole('button', { name: '배정한 주 모두 공개 (2주)' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  return { first, last, before: savedDates() }
}

async function confirmPublish(page: Page) {
  await page.getByRole('alertdialog').getByRole('button', { name: '공개', exact: true }).click()
}

async function hideDate(page: Page, date: string) {
  await dateHeader(page, date).getByRole('button').click()
  await page.getByRole('menuitem', { name: '이 열 숨기기' }).click()
  await expect(page.getByText(`${shortDate(date)} 열을 숨겼어요`)).toBeVisible()
  await expect(dateHeader(page, date)).toHaveCount(0)
}

function hiddenItem(page: Page, date: string) {
  const day = new RegExp(`(^|\\D)${shortDate(date)}(\\D|$)`)
  return page.getByRole('menuitem', { name: day }).or(page.getByRole('dialog').getByRole('button', { name: day }))
}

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

      await page.getByRole('button', { name: '배정한 주 모두 공개 (2주)' }).click()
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

    test('확인 창을 연 사이 배정이 지워지면 아무 주도 공개하지 않고 다시 확인하게 한다', async ({ page }) => {
      const { first, before } = await askToPublishTwoWeeks(page)
      clearWeek(first)
      await confirmPublish(page)

      await expect(errorToast(page)).toContainText('공개하지 않았어요')
      await expect(successToast(page)).toHaveCount(0)
      expect(savedDates()).toEqual(before)
      await expect(page.getByRole('button', { name: '배정한 주 모두 공개 (1주)' })).toBeVisible()
    })

    test('공개하는 순간 다른 연결이 배정을 지우고 있으면 끝나기를 기다렸다가 공개하지 않는다', async ({ page }) => {
      const { first, before } = await askToPublishTwoWeeks(page)
      const commit = await startClearingWeek(first)
      await confirmPublish(page)
      await expect.poll(waitingForLock, { message: '공개 요청이 지우기를 기다린다' }).toBe(1)
      await commit()

      await expect(errorToast(page)).toContainText('공개하지 않았어요')
      await expect(successToast(page)).toHaveCount(0)
      expect(savedDates()).toEqual(before)
    })

    test('공개한 뒤 응답이 끊기면 성공이라고 하지 않고, 새로고침하면 실제 상태가 보인다', async ({ page }) => {
      const { first } = await askToPublishTwoWeeks(page)
      await page.route(PUBLISH_API, async (route) => {
        await route.fetch()
        await route.abort()
      })
      await confirmPublish(page)

      await expect(errorToast(page)).toContainText('공개됐는지 알 수 없어요')
      await expect(successToast(page)).toHaveCount(0)
      await page.reload()
      await expect(dateHeader(page, first)).toBeVisible()
      await expect(dateHeader(page, first)).not.toContainText('공개 전')
    })

    test('서버에 공개 기능이 아직 없으면 실패로 알리고 아무 주도 공개하지 않는다', async ({ page }) => {
      const { before } = await askToPublishTwoWeeks(page)
      await page.route(PUBLISH_API, (route) =>
        route.continue({ url: route.request().url().replace('publish_filled_dates', 'not_yet_here') }),
      )
      await confirmPublish(page)

      await expect(errorToast(page)).toContainText('공개하지 못했어요')
      await expect(successToast(page)).toHaveCount(0)
      expect(savedDates()).toEqual(before)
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

      const list = page.getByRole('button', { name: '숨긴 날짜 (2)' })
      await waitForReact(list)
      await expectEasyToTap(list)
      await list.click()
      await expect(hiddenItem(page, second)).toBeVisible()
      await expectEasyToTap(hiddenItem(page, first))
      await hiddenItem(page, first).click()

      await expect(successToast(page)).toBeVisible()
      await expect(dateHeader(page, first)).toContainText('야외예배')
      await expect(await firstRoleCell(page, first)).toHaveText('교인 3')
      await expect(dateHeader(page, second)).toHaveCount(0)
      await expect(page.getByRole('button', { name: '숨긴 날짜 (1)' })).toBeVisible()
      expect(savedDates()).toEqual(before.map((row) => (row.date === second ? { ...row, skip: true } : row)))

      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: '특별 날짜 열' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('날짜').fill(second)
      await dialog.getByLabel('이름').fill('전도주일')
      await dialog.getByRole('button', { name: '추가', exact: true }).click()
      await expect(dateHeader(page, second)).toContainText('전도주일')
      await expect(await firstRoleCell(page, second)).toHaveText('교인 4')
      await expect(page.getByRole('button', { name: /^숨긴 날짜/ })).toHaveCount(0)
      expect(savedDates()).toEqual(before)
    })
  })
}
