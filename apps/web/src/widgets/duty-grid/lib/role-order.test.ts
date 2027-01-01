import { describe, expect, it } from 'vitest'

import { makeRole } from '../ui/duty-grid.test.helper'
import { canMove, moveInBlocks, roleSorts } from './role-order'

function role(id: string, sort: number) {
  return { ...makeRole(id, id), sort }
}

const [a, hidden, b, c] = [role('a', 10), role('hidden', 20), role('b', 30), role('c', 40)]
const blocks = [
  { name: '낮예배', roles: [a, b] },
  { name: '오후예배', roles: [c] },
]

function order(next: typeof blocks) {
  return roleSorts([a, hidden, b, c], next).map(({ id }) => id)
}

describe('역할 순서', () => {
  it('아래로 옮기면 사이에 숨은 역할이 있어도 보이는 다음 역할과 자리를 바꾼다', () => {
    expect(order(moveInBlocks(blocks, { block: 0, role: 0, delta: 1 }))).toEqual(['b', 'hidden', 'a', 'c'])
  })

  it('묶음을 옮기면 그 안의 역할이 함께 움직인다', () => {
    expect(order(moveInBlocks(blocks, { block: 1, delta: -1 }))).toEqual(['c', 'hidden', 'a', 'b'])
  })

  it('묶음의 끝에서는 더 옮기지 못한다', () => {
    expect(canMove(blocks, { block: 0, role: 1, delta: 1 })).toBe(false)
    expect(canMove(blocks, { block: 0, role: 1, delta: -1 })).toBe(true)
  })
})
