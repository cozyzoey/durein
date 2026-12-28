import { describe, expect, it } from 'vitest'

import { headerLine, headerPeople, withHeaderPeople } from './header'
import type { HeaderBlock } from './types'

const base: HeaderBlock = { id: 'h', type: 'header', title: '오후예배', time: '오후 4시', lines: '' }

describe('header people', () => {
  it('reads the old single line into separate fields', () => {
    expect(headerPeople({ ...base, lines: '사회 ○○○ 집사 · 특강 ○○○ 목사\n찬양 ○○○' })).toEqual({
      leader: '○○○ 집사',
      speaker: '○○○ 목사',
      speakerRole: '특강',
      rest: '찬양 ○○○',
    })
  })

  it('reads role labels followed by a colon', () => {
    const people = headerPeople({ ...base, lines: '사회: ○○○ 집사 · 설교: ○○○ 목사' })
    expect(people).toEqual({ leader: '○○○ 집사', speaker: '○○○ 목사', speakerRole: '설교', rest: '' })
  })

  it('keeps an unrecognised line as extra text', () => {
    expect(headerPeople({ ...base, lines: '인도 ○○○' })).toEqual({
      leader: '',
      speaker: '',
      speakerRole: '설교',
      rest: '인도 ○○○',
    })
  })

  it('prints the same line before and after splitting', () => {
    const legacy = { ...base, lines: '사회 ○○○ · 설교 ○○○' }
    const split = withHeaderPeople(legacy, headerPeople(legacy))
    expect(split.lines).toBe('')
    expect(headerLine(split)).toBe(headerLine(legacy))
  })

  it('prints role labels even when names are empty', () => {
    expect(headerLine({ ...base, leader: '', speaker: '', speakerRole: '특강' })).toBe('사회 · 특강')
  })
})
