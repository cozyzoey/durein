import { describe, expect, it } from 'vitest'

import { hymnStanzas } from './hymn'

describe('hymnStanzas', () => {
  it('numbers stanzas split on blank lines', () => {
    expect(hymnStanzas('가\n나\n\n다\r\n  \r\n라\n')).toEqual([
      { label: '1', text: '가\n나' },
      { label: '2', text: '다' },
      { label: '3', text: '라' },
    ])
  })

  it('labels the refrain without counting it as a verse', () => {
    expect(hymnStanzas('가\n\n후렴: 나\n다\n\n라')).toEqual([
      { label: '1', text: '가' },
      { label: '후렴', text: '나\n다' },
      { label: '2', text: '라' },
    ])
  })
})
