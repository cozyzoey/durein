import { describe, expect, it } from 'vitest'

import {
  button,
  chooseFromDateMenu,
  dialog,
  FIRST_WEEK,
  header,
  openBoard,
  pressButton,
  savedDates,
  savedWeek,
  SECOND_WEEK,
  sentWrites,
  setupDutyBoard,
  setWeek,
  type,
  waitUntil,
} from './duty-board.test.helper'

setupDutyBoard()

const NEW_DATE = '2027-01-06'

async function expectOnlyChanged(date: string, week: ReturnType<typeof savedWeek>, action: () => Promise<void>) {
  const before = savedDates()
  await action()
  await waitUntil(() => expect(savedWeek(date)).toEqual(week))
  expect(savedDates()).toEqual({ ...before, [date]: week })
  expect(sentWrites()).toHaveLength(1)
}

describe('날짜 하나를 고치는 메뉴', () => {
  it('빈 주의 "이 주 공개"는 확인 창 없이 그 주만 공개한다', async () => {
    setWeek(FIRST_WEEK, { status: 'draft' })
    setWeek(SECOND_WEEK, { status: 'draft' })
    await openBoard()
    expect(button(/모두 공개/)).toBeUndefined()
    await expectOnlyChanged(FIRST_WEEK, { status: 'published', label: null, skip: false }, async () => {
      await chooseFromDateMenu(FIRST_WEEK, '이 주 공개')
      expect(dialog()).toBeNull()
    })
    await waitUntil(() => expect(header(FIRST_WEEK)?.textContent).not.toContain('공개 전'))
    expect(header(SECOND_WEEK)?.textContent).toContain('공개 전')
  })

  it('"공개 취소"는 확인 창 없이 그 주만 공개 전으로 바꾼다', async () => {
    setWeek(FIRST_WEEK, { usher: '김하나' })
    await openBoard()
    await expectOnlyChanged(FIRST_WEEK, { status: 'draft', label: null, skip: false }, async () => {
      await chooseFromDateMenu(FIRST_WEEK, '공개 취소')
      expect(dialog()).toBeNull()
    })
    await waitUntil(() => expect(header(FIRST_WEEK)?.textContent).toContain('공개 전'))
  })

  it.each(['draft', 'published'] as const)('이름을 붙여도 공개 상태(%s)는 그대로다', async (status) => {
    setWeek(FIRST_WEEK, { status })
    await openBoard()
    await expectOnlyChanged(FIRST_WEEK, { status, label: '야외예배', skip: false }, async () => {
      await chooseFromDateMenu(FIRST_WEEK, '이름 붙이기')
      await waitUntil(() => expect(dialog()).not.toBeNull())
      await type(dialog()?.querySelector('input'), '야외예배')
      await pressButton('저장', dialog())
    })
    await waitUntil(() => expect(header(FIRST_WEEK)?.textContent).toContain('야외예배'))
  })
})

describe('특별 날짜 열', () => {
  it.each([
    ['없던 날짜를', false],
    ['숨긴 날짜를', true],
  ])('%s 이름과 함께 한 번에 저장해 표에 보인다', async (_title, hidden) => {
    if (hidden) setWeek(NEW_DATE, { status: 'draft', skip: true, label: '옛 이름' })
    await openBoard()
    expect(header(NEW_DATE)).toBeNull()
    await expectOnlyChanged(NEW_DATE, { status: 'draft', label: '신년예배', skip: false }, async () => {
      await pressButton('특별 날짜 열')
      await waitUntil(() => expect(dialog()).not.toBeNull())
      await type(dialog()?.querySelector('input[type="date"]'), NEW_DATE)
      await type(dialog()?.querySelector('input:not([type="date"])'), '신년예배')
      await pressButton('추가', dialog())
    })
    await waitUntil(() => expect(header(NEW_DATE)?.textContent).toContain('신년예배'))
  })
})
