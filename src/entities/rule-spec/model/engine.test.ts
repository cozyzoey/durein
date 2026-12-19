import { describe, expect, it } from 'vitest'

import { generate, matchesRRule } from './engine'
import { type CarryIn, type Roster, ruleSpecSchema } from './schema'

const empty: CarryIn = { rotation: {}, lastDate: {}, counts: {} }

const sundays = ['2026-08-02', '2026-08-09', '2026-08-16', '2026-08-23', '2026-08-30', '2026-09-06']

const roster: Roster = {
  candidates: {
    guide: [{ unit: 'A' }, { unit: 'B' }, { unit: 'C' }, { unit: 'D' }],
    prayer: [{ person: '1' }, { person: '2' }, { person: '3' }],
  },
  names: { 'u:A': '팀A', 'u:B': '팀B', 'u:C': '팀C', 'u:D': '팀D', 'p:1': '가', 'p:2': '나', 'p:3': '다' },
  absences: [],
}

describe('matchesRRule', () => {
  it('finds the last Sunday of a month', () => {
    expect(matchesRRule('FREQ=MONTHLY;BYDAY=-1SU', '2026-08-30')).toBe(true)
    expect(matchesRRule('FREQ=MONTHLY;BYDAY=-1SU', '2026-08-23')).toBe(false)
  })
})

describe('generate', () => {
  it('is deterministic for the same input', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [{ roleId: 'prayer', method: 'balanced', minGapWeeks: 2 }],
    })
    const a = generate(spec, roster, { dates: sundays, skip: [] }, empty, 's1')
    const b = generate(spec, roster, { dates: sundays, skip: [] }, empty, 's1')
    expect(a).toEqual(b)
  })

  it('rotates in order, continues from carry-in, and derives with an offset', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        { roleId: 'guide', method: 'rotation' },
        { roleId: 'clean', method: 'derived', derivedFrom: { roleId: 'guide', offset: 2 } },
      ],
    })
    const result = generate(
      spec,
      roster,
      { dates: sundays.slice(0, 3), skip: [] },
      { ...empty, rotation: { guide: 1 } },
      'x',
    )
    const guide = result.table.filter((c) => c.roleId === 'guide').map((c) => c.value)
    const clean = result.table.filter((c) => c.roleId === 'clean').map((c) => c.value)
    expect(guide).toEqual(['팀B', '팀C', '팀D'])
    expect(clean).toEqual(['팀D', '팀A', '팀B'])
    expect(result.carryOut.rotation.guide).toBe(0)
  })

  it('fills only the listed roles on a limited date and keeps the rotation going', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        { roleId: 'guide', method: 'rotation' },
        { roleId: 'prayer', method: 'rotation' },
      ],
    })
    const result = generate(
      spec,
      roster,
      { dates: ['2026-12-20', '2026-12-25', '2026-12-27'], skip: [], only: { '2026-12-25': ['guide'] } },
      empty,
      'x',
    )
    const cells = result.table.map((c) => `${c.date}:${c.roleId}:${c.value}`)
    expect(cells).toEqual([
      '2026-12-20:guide:팀A',
      '2026-12-20:prayer:가',
      '2026-12-25:guide:팀B',
      '2026-12-27:guide:팀C',
      '2026-12-27:prayer:나',
    ])
  })

  it('keeps apart pairs off the same day and defers the blocked person', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        { roleId: 'prayer', method: 'rotation' },
        { roleId: 'guide', method: 'rotation' },
      ],
      apart: [{ refs: [{ person: '1' }, { unit: 'A' }] }],
    })
    const result = generate(spec, roster, { dates: sundays.slice(0, 2), skip: [] }, empty, 'x')
    const guide = result.table.filter((c) => c.roleId === 'guide').map((c) => c.value)
    expect(guide).toEqual(['팀B', '팀A'])
  })

  it('pulls a preferred partner forward only when next in line', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        { roleId: 'prayer', method: 'rotation' },
        { roleId: 'guide', method: 'rotation' },
      ],
      together: [{ refs: [{ person: '2' }, { unit: 'C' }] }],
    })
    const result = generate(
      spec,
      roster,
      { dates: sundays.slice(0, 4), skip: [] },
      { ...empty, rotation: { prayer: 1, guide: 1 } },
      'x',
    )
    const rows = sundays.slice(0, 4).map((d) => result.table.filter((c) => c.date === d).map((c) => c.value))
    expect(rows).toEqual([
      ['나', '팀C'],
      ['다', '팀B'],
      ['가', '팀D'],
      ['나', '팀A'],
    ])
  })

  it('limits a person to once a month in a role', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        {
          roleId: 'prayer',
          method: 'rotation',
          pool: { kind: 'explicit', refs: [{ person: '1' }, { person: '2' }] },
          oncePerMonth: [{ person: '2' }],
        },
      ],
    })
    const result = generate(spec, roster, { dates: sundays.slice(0, 4), skip: [] }, empty, 'x')
    expect(result.table.map((c) => c.value)).toEqual(['가', '나', '가', '가'])
  })

  it('matches calendar rules and lunar holidays on the actual day of an offset role', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        {
          roleId: 'friday',
          method: 'manual',
          calendarRules: [
            { rrule: 'FREQ=MONTHLY;BYDAY=1FR', value: '첫째' },
            { rrule: 'FREQ=MONTHLY;BYDAY=5FR', value: '다섯째' },
          ],
        },
        { roleId: 'prayer', method: 'rotation', skipLunarHolidays: true },
      ],
    })
    const result = generate(
      spec,
      roster,
      { dates: ['2027-01-03', '2027-01-31', '2027-02-07'], skip: [], offsets: { friday: -2 } },
      empty,
      'x',
    )
    expect(result.table.map((c) => `${c.date}:${c.roleId}:${c.value}`)).toEqual([
      '2027-01-03:friday:첫째',
      '2027-01-03:prayer:가',
      '2027-01-31:friday:다섯째',
      '2027-01-31:prayer:나',
      '2027-02-07:friday:첫째',
    ])
  })

  it('lets a person serve a Friday role and a Sunday role in the same column', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        { roleId: 'prayer', method: 'fixed' },
        { roleId: 'night', method: 'fixed', pool: { kind: 'explicit', refs: [{ person: '1' }] } },
      ],
    })
    const result = generate(spec, roster, { dates: sundays.slice(0, 1), skip: [], offsets: { night: -2 } }, empty, 'x')
    expect(result.table.map((c) => c.value)).toEqual(['가', '가'])
    expect(result.warnings).toEqual([])
  })

  it('applies calendar rules without advancing the rotation', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [
        {
          roleId: 'guide',
          method: 'rotation',
          calendarRules: [{ rrule: 'FREQ=MONTHLY;BYDAY=-1SU', value: '노방전도' }],
        },
      ],
    })
    const result = generate(spec, roster, { dates: sundays, skip: [] }, empty, 'x')
    expect(result.table.map((c) => c.value)).toEqual(['팀A', '팀B', '팀C', '팀D', '노방전도', '팀A'])
  })

  it('keeps the minimum gap as a hard rule and warns instead of breaking it', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [{ roleId: 'prayer', method: 'balanced', minGapWeeks: 4 }],
    })
    const result = generate(spec, roster, { dates: sundays, skip: [] }, empty, 'x')
    const byDate = new Map(result.table.map((c) => [c.date, c.value]))
    expect(byDate.size).toBe(5)
    expect(byDate.has('2026-08-23')).toBe(false)
    expect(result.warnings.some((w) => w.date === '2026-08-23')).toBe(true)
  })

  it('spreads balanced assignments evenly', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [{ roleId: 'prayer', method: 'balanced', minGapWeeks: 0 }],
    })
    const result = generate(spec, roster, { dates: sundays, skip: [] }, empty, 'x')
    const counts = new Map<string, number>()
    for (const cell of result.table) counts.set(cell.value, (counts.get(cell.value) ?? 0) + 1)
    expect([...counts.values()]).toEqual([2, 2, 2])
  })

  it('honours skipped dates, exceptions and absences', () => {
    const spec = ruleSpecSchema.parse({
      specVersion: 1,
      roles: [{ roleId: 'guide', method: 'rotation' }],
      exceptions: [{ date: '2026-08-16', action: 'value', value: '추석연휴' }],
    })
    const result = generate(
      spec,
      { ...roster, absences: [{ key: 'u:B', from: '2026-08-01', to: '2026-08-31' }] },
      { dates: sundays.slice(0, 4), skip: ['2026-08-09'] },
      empty,
      'x',
    )
    expect(result.table.map((c) => `${c.date}:${c.value}`)).toEqual([
      '2026-08-02:팀A',
      '2026-08-16:추석연휴',
      '2026-08-23:팀C',
    ])
    expect(result.warnings[0].message).toContain('팀B')
  })
})
