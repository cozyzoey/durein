import { z } from 'zod'

export const ENGINE_VERSION = 'engine-1'
export const SPEC_VERSION = 1

export const refSchema = z.union([
  z.object({ person: z.string().min(1) }),
  z.object({ unit: z.string().min(1) }),
  z.object({ label: z.string().min(1) }),
])
export type Ref = z.infer<typeof refSchema>

export function refKey(ref: Ref) {
  if ('person' in ref) return `p:${ref.person}`
  if ('unit' in ref) return `u:${ref.unit}`
  return `l:${ref.label}`
}

export const calendarRuleSchema = z.object({
  rrule: z.string().min(1),
  value: z.string().default(''),
  advance: z.boolean().default(false),
})

export const roleRuleSchema = z.object({
  roleId: z.string().min(1),
  method: z.enum(['rotation', 'balanced', 'fixed', 'derived', 'manual']),
  pool: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('candidates') }),
      z.object({ kind: z.literal('explicit'), refs: z.array(refSchema) }),
    ])
    .default({ kind: 'candidates' }),
  derivedFrom: z.object({ roleId: z.string().min(1), offset: z.number().int() }).optional(),
  minGapWeeks: z.number().int().min(0).max(52).default(0),
  calendarRules: z.array(calendarRuleSchema).default([]),
  allowSameDayWith: z.array(z.string()).default([]),
})
export type RoleRule = z.infer<typeof roleRuleSchema>

export const exceptionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  action: z.enum(['skip', 'value']),
  value: z.string().optional(),
  roleIds: z.array(z.string()).optional(),
})

export const ruleSpecSchema = z.object({
  specVersion: z.literal(SPEC_VERSION),
  roles: z.array(roleRuleSchema),
  exceptions: z.array(exceptionSchema).default([]),
})
export type RuleSpec = z.infer<typeof ruleSpecSchema>

export type Roster = {
  candidates: Record<string, Ref[]>
  names: Record<string, string>
  absences: { key: string; from: string; to: string }[]
}

export type Calendar = {
  dates: string[]
  skip: string[]
}

export type CarryIn = {
  rotation: Record<string, number>
  lastDate: Record<string, Record<string, string>>
  counts: Record<string, Record<string, number>>
}

export type GeneratedCell = { roleId: string; date: string; value: string; ref?: Ref }
export type Warning = { roleId: string; date: string; message: string }
export type GenerateResult = { table: GeneratedCell[]; warnings: Warning[]; carryOut: CarryIn }
