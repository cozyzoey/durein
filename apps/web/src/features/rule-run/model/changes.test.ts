import { describe, expect, it } from 'vitest'

import { type ChangesInput, toChangeSet } from './changes'
import { buildAliases } from './pseudonym'

const aliases = buildAliases([
  { ref: { person: 'a' }, name: '가철수' },
  { ref: { person: 'b' }, name: '나영희' },
])

const ctx = {
  aliases,
  roles: new Map([['r1', { name: '반주', groupName: '낮예배', scheduled: true }]]),
  current: new Map([['r1|2027-01-03', '가철수']]),
  dates: new Map([['2027-01-03', { status: 'published' as const, label: null, skip: false }]]),
  candidates: new Map([['r1', [{ person: 'a' }]]]),
  names: new Map([
    ['p:a', '가철수'],
    ['p:b', '나영희'],
  ]),
}

function input(patch: Partial<ChangesInput>): ChangesInput {
  return { summary: '', cells: [], candidates: [], status: [], dates: [], roles: [], ...patch }
}

describe('toChangeSet', () => {
  it('unmasks cell values and keeps the previous value', () => {
    const result = toChangeSet(input({ cells: [{ roleId: 'r1', date: '2027-01-03', value: 'P02' }] }), ctx)
    expect(result).toMatchObject({
      ok: true,
      changes: { cells: [{ value: '나영희', before: '가철수', published: true, role: '낮예배 반주' }] },
    })
  })

  it('drops changes that match the current state', () => {
    const result = toChangeSet(
      input({
        cells: [{ roleId: 'r1', date: '2027-01-03', value: 'P01' }],
        candidates: [{ action: 'add', roleId: 'r1', ref: { person: 'P01' } }],
        status: [{ date: '2027-01-03', status: 'published' }],
      }),
      ctx,
    )
    expect(result).toEqual({ ok: false, errors: ['지금 상태와 달라지는 내용이 없어요'] })
  })

  it('resolves candidate aliases to real refs', () => {
    const result = toChangeSet(input({ candidates: [{ action: 'add', roleId: 'r1', ref: { person: 'P02' } }] }), ctx)
    expect(result).toMatchObject({ ok: true, changes: { candidates: [{ ref: { person: 'b' }, name: '나영희' }] } })
  })

  it('rejects unknown roles, aliases and bad dates', () => {
    const result = toChangeSet(
      input({
        cells: [{ roleId: 'x', date: '2027-1-3', value: '' }],
        candidates: [{ action: 'remove', roleId: 'r1', ref: { person: 'P09' } }],
      }),
      ctx,
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors).toHaveLength(3)
  })

  it('only keeps role fields that change', () => {
    const result = toChangeSet(
      input({
        roles: [
          { action: 'update', roleId: 'r1', name: '반주', groupName: '낮예배', scheduled: false },
          { action: 'add', roleId: null, name: '안내', groupName: '', scheduled: true },
        ],
      }),
      ctx,
    )
    expect(result).toMatchObject({
      ok: true,
      changes: {
        roles: [
          { action: 'update', scheduled: false },
          { action: 'add', name: '안내' },
        ],
      },
    })
  })
})
