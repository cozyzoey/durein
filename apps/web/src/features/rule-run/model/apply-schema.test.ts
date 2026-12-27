import { describe, expect, it } from 'vitest'

import { applySchema } from './apply-schema'

const seedRole = '9d373e8a-0fc6-d4f0-204a-9c1ecb9bbeb1'
const seedRef = '0def23c1-2d58-d00d-6e59-6f8e5d34dbe0'

function input(roleId: string) {
  return {
    boardId: 'serving',
    cells: [{ roleId, date: '2027-01-10', value: '가철수' }],
    candidates: [
      { action: 'add', roleId, ref: { person: seedRef } },
      { action: 'remove', roleId, ref: { unit: seedRef } },
    ],
    status: [],
    dates: [],
    roles: [{ action: 'update', roleId, name: '반주', groupName: '낮예배', scheduled: true }],
  }
}

describe('applySchema', () => {
  it('accepts md5-based seed ids that are not RFC 9562 uuids', () => {
    expect(applySchema.safeParse(input(seedRole)).success).toBe(true)
  })

  it('rejects ids that are not uuid shaped', () => {
    expect(applySchema.safeParse(input('r1')).success).toBe(false)
  })
})
