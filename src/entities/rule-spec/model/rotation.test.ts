import { describe, expect, it } from 'vitest'

import { generate } from './engine'
import { type Roster, rotationPointer, ruleSpecSchema } from './schema'

describe('rotationPointer', () => {
  it('continues after the last assigned person', () => {
    expect(rotationPointer(['a', 'b', 'c'], ['a', 'b'])).toBe(2)
  })

  it('skips a removed person and pulls the next one forward', () => {
    expect(rotationPointer(['a', 'c', 'd'], ['a', 'b', 'c', 'd', 'a', 'b'])).toBe(1)
  })

  it('places a new person after the current round', () => {
    expect(rotationPointer(['a', 'b', 'c', 'n'], ['a', 'b', 'c', 'a'])).toBe(1)
  })

  it('uses the sequence when a person appears several times', () => {
    const pool = ['x', 'y', 'x', 'y', 'x', 'z']
    expect(rotationPointer(pool, ['x', 'y', 'x', 'z', 'x'])).toBe(1)
    expect(rotationPointer(pool, ['x', 'y', 'x', 'y', 'x'])).toBe(5)
  })

  it('returns undefined without usable history', () => {
    expect(rotationPointer(['a'], ['gone'])).toBeUndefined()
    expect(rotationPointer([], ['a'])).toBeUndefined()
  })
})

const roster: Roster = {
  candidates: { lead: [{ person: '1' }, { person: '2' }, { person: '3' }], pray: [{ person: '1' }, { person: '4' }] },
  names: { 'p:1': '가', 'p:2': '나', 'p:3': '다', 'p:4': '라' },
  absences: [],
}
const dates = ['2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24']
const empty = { rotation: {}, lastDate: {}, counts: {} }

describe('generate with held cells and same-day conflicts', () => {
  it('keeps held cells and advances the rotation past them', () => {
    const spec = ruleSpecSchema.parse({ specVersion: 1, roles: [{ roleId: 'lead', method: 'rotation' }] })
    const result = generate(
      spec,
      roster,
      { dates, skip: [], fixed: { 'lead|2027-01-10': { value: '다', ref: { person: '3' } } } },
      empty,
      's',
    )
    expect(result.table.map((c) => c.value)).toEqual(['가', '다', '다', '가'])
    expect(result.table[1].fixed).toBe(true)
  })

  it('defers a person who already serves that day to the next turn', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        { roleId: 'lead', method: 'rotation' },
        { roleId: 'pray', method: 'rotation' },
      ],
    })
    const result = generate(spec, roster, { dates, skip: [] }, empty, 's')
    const pray = result.table.filter((c) => c.roleId === 'pray').map((c) => c.value)
    expect(pray).toEqual(['라', '가', '가', '라'])
  })
})
