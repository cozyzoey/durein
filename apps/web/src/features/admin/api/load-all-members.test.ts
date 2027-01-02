import { describe, expect, it } from 'vitest'

import type { Member } from '../model/member'
import { loadAllMembers, PAGE_SIZE } from './load-all-members'

function accounts(count: number) {
  return Array.from({ length: count }, (_, index) => ({ id: `${index}` }) as Member)
}

function pagesOf(all: Member[]) {
  return async (from: number, to: number) => ({ data: all.slice(from, Math.min(to + 1, from + 1000)), error: null })
}

describe('loadAllMembers', () => {
  it.each([0, 1, PAGE_SIZE, PAGE_SIZE + 1, PAGE_SIZE * 2 + 1])('계정이 %i개여도 빠짐없이 읽는다', async (count) => {
    const all = accounts(count)
    expect(await loadAllMembers(pagesOf(all))).toEqual(all)
  })

  it('뒤쪽을 읽다가 실패하면 일부만 돌려주지 않는다', async () => {
    const loadPage = async (from: number) =>
      from === 0 ? { data: accounts(PAGE_SIZE), error: null } : { data: null, error: new Error('끊김') }
    expect(await loadAllMembers(loadPage)).toBeNull()
  })
})
