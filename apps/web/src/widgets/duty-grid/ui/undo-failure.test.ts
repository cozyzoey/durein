import { describe, expect, it } from 'vitest'

import {
  button,
  cell,
  chooseFromDateMenu,
  dialog,
  expectOnlyErrorAfter,
  failSaves,
  FIRST_WEEK,
  header,
  openBoard,
  press,
  pressButton,
  savedWeek,
  setupDutyBoard,
  setWeek,
  undoButton,
  waitUntil,
} from './duty-board.test.helper'

setupDutyBoard()

const LABEL = '야외예배'

function hiddenDatesButton() {
  return button('숨긴 날짜 (1)')
}

function hiddenDateItem() {
  return [...document.querySelectorAll('button, [role="menuitem"]')].find(
    (element) => !element.closest('table, [data-sonner-toast]') && element.textContent?.includes('12/13'),
  )
}

async function openHiddenDates() {
  if (!hiddenDateItem()) await pressButton('숨긴 날짜 (1)')
  await waitUntil(() => expect(hiddenDateItem(), '숨긴 날짜 목록의 12/13').toBeDefined())
}

async function hideWeek() {
  setWeek(FIRST_WEEK, { label: LABEL, usher: '김하나' })
  await openBoard()
  await chooseFromDateMenu(FIRST_WEEK, '이 열 숨기기')
  await waitUntil(() => expect(undoButton(), '숨긴 뒤 알림의 되돌리기').toBeDefined())
  await waitUntil(() => expect(header(FIRST_WEEK)).toBeNull())
}

describe('날짜를 바꾸다 저장에 실패하면 오류 알림만 나온다', () => {
  it('숨기기가 실패하면 열이 표에 남고 되돌리기와 숨긴 날짜가 없다', async () => {
    setWeek(FIRST_WEEK, { label: LABEL, usher: '김하나' })
    await openBoard()
    failSaves()
    await expectOnlyErrorAfter(() => chooseFromDateMenu(FIRST_WEEK, '이 열 숨기기'))
    expect(header(FIRST_WEEK)?.textContent).toContain(LABEL)
    expect(cell(FIRST_WEEK)?.textContent).toBe('김하나')
    expect(undoButton()).toBeUndefined()
    expect(button(/^숨긴 날짜/)).toBeUndefined()
  })

  it('숨기기를 되돌리다 실패하면 열이 숨긴 날짜에 남는다', async () => {
    await hideWeek()
    failSaves()
    await expectOnlyErrorAfter(() => press(undoButton()))
    expect(savedWeek(FIRST_WEEK).skip).toBe(true)
    expect(header(FIRST_WEEK)).toBeNull()
    expect(hiddenDatesButton()).toBeDefined()
  })

  it('모두 공개를 되돌리다 실패하면 공개된 채로 보인다', async () => {
    setWeek(FIRST_WEEK, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (1주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    await pressButton(/공개/, dialog())
    await waitUntil(() => expect(undoButton(), '공개한 뒤 알림의 되돌리기').toBeDefined())
    failSaves()
    await expectOnlyErrorAfter(() => press(undoButton()))
    expect(savedWeek(FIRST_WEEK).status).toBe('published')
    expect(header(FIRST_WEEK)).not.toBeNull()
    expect(header(FIRST_WEEK)?.textContent).not.toContain('공개 전')
  })

  it('숨긴 날짜에서 되살리다 실패하면 목록에 남고, 다시 누르면 되살아난다', async () => {
    setWeek(FIRST_WEEK, { label: LABEL, usher: '김하나', skip: true })
    await openBoard()
    await openHiddenDates()
    failSaves()
    await expectOnlyErrorAfter(() => press(hiddenDateItem()))
    expect(savedWeek(FIRST_WEEK).skip).toBe(true)
    expect(header(FIRST_WEEK)).toBeNull()

    failSaves(false)
    await openHiddenDates()
    await press(hiddenDateItem())
    await waitUntil(() => expect(header(FIRST_WEEK)?.textContent).toContain(LABEL))
    expect(cell(FIRST_WEEK)?.textContent).toBe('김하나')
    expect(button(/^숨긴 날짜/)).toBeUndefined()
  })
})
