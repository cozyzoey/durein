import { describe, expect, it } from 'vitest'

import {
  beforeNextSave,
  button,
  cell,
  dialog,
  endRole,
  expectOnlyErrorAfter,
  failSaves,
  FIRST_WEEK,
  openBoard,
  press,
  pressButton,
  republishElsewhere,
  savedDates,
  savedWeek,
  SECOND_WEEK,
  sentWrites,
  setupDutyBoard,
  setWeek,
  THIRD_WEEK,
  toasts,
  type,
  undoButton,
  usher,
  waitUntil,
} from './duty-board.test.helper'

setupDutyBoard()

function publishButton(weeks: number) {
  return button(`배정한 주 모두 공개 (${weeks}주)`)
}

describe('배정한 주 모두 공개', () => {
  it('표에 보이는 배정이 있는 주만 세어 날짜를 보여 주고, 취소하면 저장하지 않는다', async () => {
    setWeek(FIRST_WEEK, { status: 'draft', usher: '김하나' })
    setWeek(SECOND_WEEK, { status: 'draft', unlisted: '나영희' })
    setWeek(THIRD_WEEK, { status: 'draft', usher: '박두리' })
    await openBoard()
    const before = savedDates()

    await pressButton('배정한 주 모두 공개 (2주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    const text = dialog()?.textContent
    expect(text).toContain('12/13')
    expect(text).toContain('12/27')
    expect(text).not.toContain('12/20')
    expect(text).toContain('배정이 없는 1주는 공개하지 않아요')

    await pressButton('취소', dialog())
    await waitUntil(() => expect(dialog()).toBeNull())
    expect(sentWrites()).toEqual([])
    expect(savedDates()).toEqual(before)
  })

  it('공개 전 주가 모두 비면 단추가 0주로 꺼지고, 칸을 채우면 새로고침 없이 1주로 켜진다', async () => {
    for (const date of [FIRST_WEEK, SECOND_WEEK]) setWeek(date, { status: 'draft' })
    await openBoard()
    expect(publishButton(0)?.disabled).toBe(true)

    await press(cell(FIRST_WEEK))
    await waitUntil(() => expect(dialog()).not.toBeNull())
    await type(dialog()?.querySelector('input#cell-value'), '김하나')
    await pressButton('저장', dialog())
    await waitUntil(() => expect(publishButton(1)?.disabled).toBe(false))
  })

  it.each([
    ['배정이 지워지면', () => setWeek(FIRST_WEEK, { usher: '' })],
    ['이미 공개되면', () => setWeek(FIRST_WEEK, { status: 'published' })],
    ['날짜가 숨겨지면', () => setWeek(FIRST_WEEK, { skip: true })],
  ])('확인 창을 연 사이 다른 사람이 바꿔 %s 공개하지 않고 알린다', async (_title, change) => {
    for (const date of [FIRST_WEEK, SECOND_WEEK]) setWeek(date, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (2주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    change()
    await expectOnlyErrorAfter(() => pressButton(/공개/, dialog()))
    expect(savedWeek(SECOND_WEEK).status).toBe('draft')
    expect(undoButton()).toBeUndefined()
    await waitUntil(() => expect(publishButton(1)).toBeDefined())
  })

  it('확인 창을 연 사이 역할의 기간이 끝나 배정이 표에서 사라지면 공개하지 않고 알린다', async () => {
    setWeek(FIRST_WEEK, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (1주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    endRole(usher, '2026-11-30')
    await expectOnlyErrorAfter(() => pressButton(/공개/, dialog()))
    expect(savedWeek(FIRST_WEEK).status).toBe('draft')
  })

  it('되돌리기 전에 다른 사람이 다시 공개한 주는 공개된 채로 두고, 되돌린 주 수를 알린다', async () => {
    for (const date of [FIRST_WEEK, SECOND_WEEK]) setWeek(date, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (2주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    await pressButton(/공개/, dialog())
    await waitUntil(() => expect(undoButton()).toBeDefined())
    republishElsewhere(FIRST_WEEK)
    await press(undoButton())
    await waitUntil(() => expect(document.body.textContent).toContain('1주만 공개를 취소했어요'))
    expect([savedWeek(FIRST_WEEK).status, savedWeek(SECOND_WEEK).status]).toEqual(['published', 'draft'])
  })

  it('공개를 저장하는 순간 배정이 지워져도 빈 주를 공개한 채로 두지 않는다', async () => {
    for (const date of [FIRST_WEEK, SECOND_WEEK]) setWeek(date, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (2주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    beforeNextSave(() => setWeek(FIRST_WEEK, { usher: '' }))
    await expectOnlyErrorAfter(() => pressButton(/공개/, dialog()))
    expect([savedWeek(FIRST_WEEK).status, savedWeek(SECOND_WEEK).status]).toEqual(['draft', 'draft'])
    expect(undoButton()).toBeUndefined()
    await waitUntil(() => expect(publishButton(1)).toBeDefined())
  })

  it.each([
    ['권한이 없으면', 'forbidden' as const],
    ['공개 기능이 아직 서버에 없으면', 'missing' as const],
  ])('%s 오류 알림만 나오고 되돌리기가 없으며 공개 전으로 남는다', async (_title, failure) => {
    setWeek(FIRST_WEEK, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (1주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    failSaves(failure)
    await expectOnlyErrorAfter(() => pressButton(/공개/, dialog()))
    expect(toasts('error')[0].textContent).toContain('공개하지 못했어요')
    expect(undoButton()).toBeUndefined()
    expect(sentWrites()).toHaveLength(1)
    expect(savedWeek(FIRST_WEEK).status).toBe('draft')
    expect(publishButton(1)).toBeDefined()
  })

  it.each([
    ['요청이 닿기 전에', 'offline' as const],
    ['공개한 뒤 응답이 오기 전에', 'lost' as const],
  ])('%s 연결이 끊기면 성공이라고 하지 않고 확인하라고 알린다', async (_title, failure) => {
    setWeek(FIRST_WEEK, { status: 'draft', usher: '김하나' })
    await openBoard()
    await pressButton('배정한 주 모두 공개 (1주)')
    await waitUntil(() => expect(dialog()).not.toBeNull())
    failSaves(failure)
    await expectOnlyErrorAfter(() => pressButton(/공개/, dialog()))
    expect(toasts('error')[0].textContent).toContain('공개됐는지 알 수 없어요')
  })
})
