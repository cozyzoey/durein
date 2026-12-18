import { z } from 'zod'

import { matchesRRule } from '@/entities/rule-spec/model/engine'
import { type Ref, type RuleSpec, ruleSpecSchema, SPEC_VERSION } from '@/entities/rule-spec/model/schema'

import { type Alias, maskRef, unmaskRef, unmaskText } from './pseudonym'

const refOut = z.union([
  z.strictObject({ person: z.string() }),
  z.strictObject({ unit: z.string() }),
  z.strictObject({ label: z.string() }),
])

export const proposalSchema = z.strictObject({
  summary: z.string(),
  unsupported: z.array(z.string()),
  spec: z.strictObject({
    roles: z.array(
      z.strictObject({
        roleId: z.string(),
        method: z.enum(['rotation', 'balanced', 'fixed', 'derived', 'manual']),
        pool: z.union([
          z.strictObject({ kind: z.literal('candidates') }),
          z.strictObject({ kind: z.literal('explicit'), refs: z.array(refOut) }),
        ]),
        derivedFrom: z.union([z.strictObject({ roleId: z.string(), offset: z.number().int() }), z.null()]),
        minGapWeeks: z.number().int(),
        calendarRules: z.array(z.strictObject({ rrule: z.string(), value: z.string(), advance: z.boolean() })),
        allowSameDayWith: z.array(z.string()),
      }),
    ),
    exceptions: z.array(
      z.strictObject({
        date: z.string(),
        action: z.enum(['skip', 'value']),
        value: z.union([z.string(), z.null()]),
        roleIds: z.union([z.array(z.string()), z.null()]),
      }),
    ),
  }),
})
export type Proposal = z.infer<typeof proposalSchema>

export function maskSpec(spec: RuleSpec, aliases: Alias[]) {
  return {
    ...spec,
    roles: spec.roles.map((rule) => ({
      ...rule,
      pool:
        rule.pool.kind === 'explicit'
          ? { kind: 'explicit' as const, refs: rule.pool.refs.map((r) => maskRef(r, aliases)) }
          : rule.pool,
    })),
  }
}

export function toRuleSpec(
  proposal: Proposal,
  aliases: Alias[],
  roleIds: string[],
): { ok: true; spec: RuleSpec; summary: string; unsupported: string[] } | { ok: false; errors: string[] } {
  const known = new Set(roleIds)
  const errors: string[] = []
  const roles = proposal.spec.roles.map((rule) => {
    if (!known.has(rule.roleId)) errors.push(`없는 역할 id: ${rule.roleId}`)
    if (rule.method === 'derived' && (!rule.derivedFrom || !known.has(rule.derivedFrom.roleId))) {
      errors.push(`${rule.roleId}: derived 방식은 derivedFrom.roleId가 있는 역할이어야 해요`)
    }
    for (const other of rule.allowSameDayWith)
      if (!known.has(other)) errors.push(`${rule.roleId}: allowSameDayWith에 없는 역할 id ${other}`)
    for (const c of rule.calendarRules) {
      try {
        matchesRRule(c.rrule, '2026-01-04')
      } catch {
        errors.push(`${rule.roleId}: 읽을 수 없는 rrule ${c.rrule}`)
      }
    }
    const refs: Ref[] = []
    if (rule.pool.kind === 'explicit') {
      for (const ref of rule.pool.refs) {
        const real = unmaskRef(ref, aliases)
        if (real) refs.push(real)
        else errors.push(`${rule.roleId}: 모르는 사람 또는 단위 ${JSON.stringify(ref)}`)
      }
    }
    return {
      roleId: rule.roleId,
      method: rule.method,
      pool: rule.pool.kind === 'explicit' ? { kind: 'explicit' as const, refs } : rule.pool,
      derivedFrom: rule.derivedFrom ?? undefined,
      minGapWeeks: rule.minGapWeeks,
      calendarRules: rule.calendarRules.map((c) => ({ ...c, value: unmaskText(c.value, aliases) })),
      allowSameDayWith: rule.allowSameDayWith,
    }
  })
  const exceptions = proposal.spec.exceptions.map((e) => ({
    date: e.date,
    action: e.action,
    value: e.value === null ? undefined : unmaskText(e.value, aliases),
    roleIds: e.roleIds ?? undefined,
  }))
  const parsed = ruleSpecSchema.safeParse({ specVersion: SPEC_VERSION, roles, exceptions })
  if (!parsed.success) errors.push(...parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`))
  if (errors.length || !parsed.success) return { ok: false, errors }
  return {
    ok: true,
    spec: parsed.data,
    summary: unmaskText(proposal.summary, aliases),
    unsupported: proposal.unsupported.map((u) => unmaskText(u, aliases)),
  }
}
