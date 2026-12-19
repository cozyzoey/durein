import { z } from 'zod'

export const ENGINE_VERSION = 'engine-2'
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
  oncePerMonth: z.array(refSchema).default([]),
  skipLunarHolidays: z.boolean().default(false),
})
export type RoleRule = z.infer<typeof roleRuleSchema>

export const exceptionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  action: z.enum(['skip', 'value']),
  value: z.string().optional(),
  roleIds: z.array(z.string()).optional(),
})

export const pairSchema = z.object({
  refs: z.tuple([refSchema, refSchema]),
  roleIds: z.array(z.string()).default([]),
})
export type Pair = z.infer<typeof pairSchema>

export const ruleSpecSchema = z.object({
  specVersion: z.literal(SPEC_VERSION),
  roles: z.array(roleRuleSchema),
  exceptions: z.array(exceptionSchema).default([]),
  apart: z.array(pairSchema).default([]),
  together: z.array(pairSchema).default([]),
})
export type RuleSpec = z.infer<typeof ruleSpecSchema>

export type Roster = {
  candidates: Record<string, Ref[]>
  names: Record<string, string>
  absences: { key: string; from: string; to: string }[]
}

export type FixedCell = { value: string; ref?: Ref }

export type Calendar = {
  dates: string[]
  skip: string[]
  fixed?: Record<string, FixedCell>
  only?: Record<string, string[]>
  offsets?: Record<string, number>
}

export type CarryIn = {
  rotation: Record<string, number>
  lastDate: Record<string, Record<string, string>>
  counts: Record<string, Record<string, number>>
  ahead?: Record<string, number[]>
}

export type GeneratedCell = { roleId: string; date: string; value: string; ref?: Ref; fixed?: boolean }
export type Warning = { roleId: string; date: string; message: string }
export type GenerateResult = { table: GeneratedCell[]; warnings: Warning[]; carryOut: CarryIn }

export function rotationPointer(pool: string[], history: string[]) {
  const n = pool.length
  const known = new Set(pool)
  const seq = history.filter((key) => known.has(key)).slice(-2 * n)
  if (n === 0 || seq.length === 0) return undefined
  let best = -1
  let bestCost = Infinity
  for (let end = 0; end < n; end++) {
    if (pool[end] !== seq[seq.length - 1]) continue
    let cost = 0
    let pos = end
    for (let j = seq.length - 2; j >= 0; j--) {
      let step = 1
      while (pool[(((pos - step) % n) + n) % n] !== seq[j]) step++
      cost += step - 1
      pos = (((pos - step) % n) + n) % n
    }
    if (cost < bestCost) {
      bestCost = cost
      best = end
    }
  }
  return (best + 1) % n
}
