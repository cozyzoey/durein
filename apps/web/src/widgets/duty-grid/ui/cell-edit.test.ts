import { describe, expect, it } from 'vitest'

import {
  click,
  clickButton,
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
  typeName,
  waitForClose,
  waitForSaveFailure,
} from './duty-grid.test.helper'

setupDutyGrid()

const role = makeRole('usher', '안내')
const assignments = [makeAssignment(role, FIRST_WEEK, '김하나')]

describe('칸 비우기', () => {
  it('누르면 빈 값을 한 번 요청하고, 창이 닫히고 칸이 빈다', async () => {
    await renderGrid({ role, assignments })
    await openCell(FIRST_WEEK)
    await clickButton('칸 비우기')
    await waitForClose()
    expect(savedItems()).toEqual([[{ role_id: role.id, date: FIRST_WEEK, value: '' }]])
    expect(tableCell(FIRST_WEEK).textContent).toBe('')
  })

  it('서버가 오류를 돌려주면 창이 닫히지 않고 담당자가 남는다', async () => {
    failSaves()
    await renderGrid({ role, assignments })
    await openCell(FIRST_WEEK)
    await clickButton('칸 비우기')
    await waitForSaveFailure()
    expect(dialog()).not.toBeNull()
    expect(tableCell(FIRST_WEEK).textContent).toBe('김하나')
  })
})

describe('빈칸 편집', () => {
  it('열면 입력란이 비어 있고 저장 버튼이 꺼져 있으며 칸 비우기가 없다', async () => {
    await renderGrid({ role, assignments })
    await openCell(SECOND_WEEK)
    expect(nameInput().value).toBe('')
    expect(saveButton().disabled).toBe(true)
    expect(dialogButton('칸 비우기')).toBeUndefined()
  })

  it('이름을 써서 저장하면 한 번 요청하고, 창이 닫히고 표에 이름이 보인다', async () => {
    await renderGrid({ role, assignments })
    await openCell(SECOND_WEEK)
    await typeName('나영희')
    await clickButton('저장')
    await waitForClose()
    expect(savedItems()).toEqual([[{ role_id: role.id, date: SECOND_WEEK, value: '나영희' }]])
    expect(tableCell(SECOND_WEEK).textContent).toBe('나영희')
  })
})

describe('읽기 화면', () => {
  it('담당자가 있는 칸이 버튼이 아니고, 눌러도 편집 창이 열리지 않는다', async () => {
    await renderGrid({ role, assignments, canEdit: false })
    const cell = tableCell(FIRST_WEEK)
    expect(cell.textContent).toBe('김하나')
    expect(cell.closest('td')?.querySelector('button')).toBeNull()
    expect(cell.tagName).not.toBe('BUTTON')

    await click(cell)
    expect(dialog()).toBeNull()
  })
})
