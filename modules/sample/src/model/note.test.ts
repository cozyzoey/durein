import { toFormData } from '@durein/platform/form-data'
import { describe, expect, it } from 'vitest'

import { parseNote, TITLE_MAX } from './note'

describe('parseNote', () => {
  it('앞뒤 공백을 지운다', () => {
    expect(parseNote(toFormData({ title: ' 제목 ', body: ' 내용 ' }))).toEqual({
      note: { title: '제목', body: '내용' },
    })
  })

  it('제목이 없거나 길면 막는다', () => {
    expect(parseNote(toFormData({ title: ' ' })).error).toBeDefined()
    expect(parseNote(toFormData({ title: 'ㄱ'.repeat(TITLE_MAX + 1) })).error).toBeDefined()
  })
})
