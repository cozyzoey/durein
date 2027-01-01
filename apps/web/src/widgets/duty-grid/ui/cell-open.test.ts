import { describe, expect, it } from 'vitest'

import {
  clickButton,
  closeDialog,
  dialog,
  dialogButton,
  failSaves,
  FIRST_WEEK,
  makeAssignment,
  makeRole,
  nameInput,
  openCell,
  renderGrid,
  saveButton,
  savedItems,
  SECOND_WEEK,
  setupDutyGrid,
  tableCell,
  THIRD_WEEK,
  typeName,
  waitForClose,
  waitForSaveFailure,
} from './duty-grid.test.helper'

setupDutyGrid()

const role = makeRole('usher', '안내')

describe('담당자가 있는 칸 열기', () => {
  it.each([
    ['섬김표', 'serving'],
    ['봉사표', 'volunteer'],
  ] as const)('%s에서 칸을 처음 열면 입력란에 그 칸의 담당자가 있다', async (_title, board) => {
    const boardRole = makeRole('usher', '안내', board)
    await renderGrid({ role: boardRole, assignments: [makeAssignment(boardRole, FIRST_WEEK, '김하나')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')
  })

  it('바꾸지 않으면 저장 버튼이 꺼져 있고, 눌러도 저장하지 않아 담당자가 남는다', async () => {
    await renderGrid({ role, assignments: [makeAssignment(role, FIRST_WEEK, '김하나')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')
    expect(saveButton().disabled).toBe(true)

    await clickButton('저장')
    expect(savedItems()).toEqual([])
    expect(tableCell(FIRST_WEEK).textContent).toBe('김하나')
  })

  it('칸을 옮겨 가며 열면 칸마다 자기 담당자가 보이고, 빈칸에는 앞 칸의 이름이 남지 않는다', async () => {
    await renderGrid({
      role,
      assignments: [makeAssignment(role, FIRST_WEEK, '김하나'), makeAssignment(role, SECOND_WEEK, '나영희')],
    })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')
    await closeDialog()

    await openCell(SECOND_WEEK)
    expect(nameInput().value).toBe('나영희')
    await closeDialog()

    await openCell(THIRD_WEEK)
    expect(nameInput().value).toBe('')
  })

  it('다른 이름으로 바꿔 저장하면 한 번만 요청하고, 표와 다시 연 입력란에 새 이름이 있다', async () => {
    await renderGrid({ role, assignments: [makeAssignment(role, FIRST_WEEK, '김하나')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')

    await typeName('나영희')
    await clickButton('저장')
    await waitForClose()
    expect(savedItems()).toEqual([[{ role_id: role.id, date: FIRST_WEEK, value: '나영희' }]])
    expect(tableCell(FIRST_WEEK).textContent).toBe('나영희')

    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('나영희')
  })

  it('고친 뒤 저장하지 않고 닫았다가 다시 열면 원래 담당자가 있다', async () => {
    await renderGrid({ role, assignments: [makeAssignment(role, FIRST_WEEK, '김하나')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')

    await typeName('나영희')
    expect(nameInput().value).toBe('나영희')
    await closeDialog()

    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')
    expect(savedItems()).toEqual([])
  })

  it('줄바꿈으로 나뉜 두 이름을 바꾸지 않으면 저장하지 않고 줄바꿈까지 그대로 둔다', async () => {
    await renderGrid({ role, assignments: [makeAssignment(role, FIRST_WEEK, '김하나\n나영희')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toContain('김하나')
    expect(nameInput().value).toContain('나영희')
    expect(saveButton().disabled).toBe(true)

    await clickButton('저장')
    expect(savedItems()).toEqual([])
    expect(tableCell(FIRST_WEEK).textContent).toBe('김하나\n나영희')
  })

  it('입력란을 직접 모두 지우고 저장하면 빈 값을 한 번 요청하고 칸이 빈다', async () => {
    await renderGrid({ role, assignments: [makeAssignment(role, FIRST_WEEK, '김하나')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')

    await typeName('')
    expect(saveButton().disabled).toBe(false)
    await clickButton('저장')
    await waitForClose()
    expect(savedItems()).toEqual([[{ role_id: role.id, date: FIRST_WEEK, value: '' }]])
    expect(tableCell(FIRST_WEEK).textContent).toBe('')
  })

  it('추천 이름에 현재 담당자가 없고, 다른 이름을 누르면 바로 한 번 저장하고 창이 닫힌다', async () => {
    await renderGrid({
      role,
      assignments: [makeAssignment(role, FIRST_WEEK, '김하나')],
      suggestions: ['김하나', '나영희'],
    })
    await openCell(FIRST_WEEK)
    expect(dialogButton('나영희')).toBeDefined()
    expect(dialogButton('김하나')).toBeUndefined()

    await clickButton('나영희')
    await waitForClose()
    expect(savedItems()).toEqual([[{ role_id: role.id, date: FIRST_WEEK, value: '나영희' }]])
    expect(tableCell(FIRST_WEEK).textContent).toBe('나영희')
  })

  it('추천 이름을 눌러 저장하다 실패하면 창이 남고 표에는 원래 담당자가 있다', async () => {
    failSaves()
    await renderGrid({
      role,
      assignments: [makeAssignment(role, FIRST_WEEK, '김하나')],
      suggestions: ['나영희'],
    })
    await openCell(FIRST_WEEK)
    await clickButton('나영희')
    await waitForSaveFailure()
    expect(dialog()).not.toBeNull()
    expect(tableCell(FIRST_WEEK).textContent).toBe('김하나')
  })

  it('바꿔 저장하다 서버가 오류를 돌려주면 창과 입력한 이름이 남고 표에는 원래 담당자가 있다', async () => {
    failSaves()
    await renderGrid({ role, assignments: [makeAssignment(role, FIRST_WEEK, '김하나')] })
    await openCell(FIRST_WEEK)
    expect(nameInput().value).toBe('김하나')

    await typeName('나영희')
    await clickButton('저장')
    await waitForSaveFailure()
    expect(dialog()).not.toBeNull()
    expect(nameInput().value).toBe('나영희')
    expect(tableCell(FIRST_WEEK).textContent).toBe('김하나')
  })
})
