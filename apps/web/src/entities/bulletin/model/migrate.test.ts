import { describe, expect, it } from 'vitest'

import { migrateDoc } from './migrate'

describe('migrateDoc', () => {
  it('moves boxed text blocks to css rules and drops the flag', () => {
    const doc = migrateDoc({
      version: 1,
      panels: {
        notice: [
          { id: 'a', type: 'text', boxed: true },
          { id: 'b', type: 'text', boxed: false },
        ],
        cover: [],
        day: [],
        pm: [],
      },
    }) as { version: number; panels: { notice: object[] }; css: { target: string }[] }
    expect(doc.version).toBe(2)
    expect(doc.panels.notice).toEqual([
      { id: 'a', type: 'text' },
      { id: 'b', type: 'text' },
    ])
    expect(doc.css.map((rule) => rule.target)).toEqual(['a'])
  })
})
