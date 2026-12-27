import { describe, expect, it } from 'vitest'

import { boardRange } from './load-board'

describe('boardRange', () => {
  it('지난 주일이라도 토요일 칸이 남았으면 포함한다', () => {
    expect(boardRange('2026-12-21', 52, 6)).toEqual({ from: '2026-12-15', to: '2027-12-19' })
  })

  it('뒤로 볼 날이 없으면 오늘부터 시작한다', () => {
    expect(boardRange('2026-12-21', 26).from).toBe('2026-12-21')
  })
})
