import { describe, expect, it } from 'vitest'

import { type Proposal, proposalSchema, toRuleSpec } from './proposal'
import { buildAliases, createUnmaskStream, maskText, unmaskText } from './pseudonym'
import { toolInputSchema } from './tool-schema'

const aliases = buildAliases([
  { ref: { person: 'b' }, name: '나영희' },
  { ref: { person: 'a' }, name: '가철수' },
  { ref: { unit: 'u1' }, name: '찬양팀' },
  { ref: { person: 'c' }, name: '가철' },
])

function proposal(patch: Partial<Proposal['spec']['roles'][number]> = {}): Proposal {
  return {
    summary: 'P01 다음 P02',
    unsupported: [],
    spec: {
      roles: [
        {
          roleId: 'prayer',
          method: 'rotation',
          pool: { kind: 'explicit', refs: [{ person: 'P01' }, { person: 'P03' }, { label: '제직 전체' }] },
          derivedFrom: null,
          minGapWeeks: 0,
          calendarRules: [{ rrule: 'FREQ=MONTHLY;BYDAY=-1SU', value: 'U01', advance: false }],
          allowSameDayWith: [],
          ...patch,
        },
      ],
      exceptions: [{ date: '2026-12-25', action: 'skip', value: null, roleIds: null }],
    },
  }
}

describe('pseudonym', () => {
  it('assigns stable aliases by id', () => {
    expect(aliases.map((a) => a.alias)).toEqual(['P01', 'P02', 'P03', 'U01'])
  })

  it('masks longer names first and round-trips', () => {
    const text = '가철수는 가철 다음, 나영희는 찬양팀과 함께'
    const masked = maskText(text, aliases)
    expect(masked).toBe('P01는 P03 다음, P02는 U01과 함께')
    expect(unmaskText(masked, aliases)).toBe(text)
  })

  it('unmasks aliases split across stream chunks', () => {
    const stream = createUnmaskStream(aliases)
    const out = ['P', '0', '1 다음은 P0', '2', ' 입니다 P'].map((c) => stream.push(c)).join('') + stream.flush()
    expect(out).toBe('가철수 다음은 나영희 입니다 P')
  })
})

describe('toRuleSpec', () => {
  it('maps aliases back to real refs', () => {
    const result = toRuleSpec(proposal(), aliases, ['prayer'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const rule = result.spec.roles[0]
    expect(rule.pool).toEqual({ kind: 'explicit', refs: [{ person: 'a' }, { person: 'c' }, { label: '제직 전체' }] })
    expect(rule.calendarRules[0].value).toBe('찬양팀')
    expect(result.summary).toBe('가철수 다음 나영희')
    expect(result.spec.exceptions[0]).toEqual({ date: '2026-12-25', action: 'skip' })
  })

  it('rejects unknown roles, aliases and broken derived rules', () => {
    const result = toRuleSpec(
      proposal({ roleId: 'ghost', method: 'derived', pool: { kind: 'explicit', refs: [{ person: 'P99' }] } }),
      aliases,
      ['prayer'],
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toHaveLength(3)
  })

  it('rejects a unit alias used as a person', () => {
    const result = toRuleSpec(proposal({ pool: { kind: 'explicit', refs: [{ person: 'U01' }] } }), aliases, ['prayer'])
    expect(result.ok).toBe(false)
  })
})

describe('proposalSchema', () => {
  it('produces a strict-tool compatible JSON schema', () => {
    const json = JSON.stringify(toolInputSchema(proposalSchema))
    expect(json).not.toMatch(/"(\$schema|minimum|maximum|minLength|maxLength|pattern)"/)
    expect(json).toMatch(/"additionalProperties":false/)
  })
})
