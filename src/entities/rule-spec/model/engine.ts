import { RRule, rrulestr } from 'rrule'

import { LUNAR_HOLIDAYS } from './lunar-holidays'
import {
  type Calendar,
  type Pair,
  type CarryIn,
  type GenerateResult,
  type GeneratedCell,
  type Ref,
  refKey,
  type Roster,
  type RuleSpec,
  type Warning,
} from './schema'

function hash(input: string) {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)
}

const ruleCache = new Map<string, RRule>()

export function matchesRRule(rule: string, date: string) {
  const year = date.slice(0, 4)
  const cacheKey = `${year}|${rule}`
  let parsed = ruleCache.get(cacheKey)
  if (!parsed) {
    parsed = rrulestr(`DTSTART:${year}0101T000000Z\nRRULE:${rule}`) as RRule
    ruleCache.set(cacheKey, parsed)
  }
  const day = new Date(`${date}T00:00:00Z`)
  return parsed.between(day, day, true).length > 0
}

function shiftDate(date: string, days: number) {
  if (!days) return date
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function cloneCarry(carry: CarryIn): CarryIn {
  return {
    rotation: { ...carry.rotation },
    lastDate: Object.fromEntries(Object.entries(carry.lastDate).map(([k, v]) => [k, { ...v }])),
    counts: Object.fromEntries(Object.entries(carry.counts).map(([k, v]) => [k, { ...v }])),
    ahead: Object.fromEntries(Object.entries(carry.ahead ?? {}).map(([k, v]) => [k, [...v]])),
  }
}

export function generate(
  spec: RuleSpec,
  roster: Roster,
  calendar: Calendar,
  carryIn: CarryIn,
  seed: string,
): GenerateResult {
  const state = cloneCarry(carryIn)
  const table: GeneratedCell[] = []
  const warnings: Warning[] = []
  const skip = new Set(calendar.skip)
  const fixed = calendar.fixed ?? {}
  const usedIndex = new Map<string, number>()
  const offsetOf = (roleId: string) => calendar.offsets?.[roleId] ?? 0

  function pairApplies(pair: Pair, roleId: string) {
    return pair.roleIds.length === 0 || pair.roleIds.includes(roleId)
  }

  function partners(pairs: Pair[], roleId: string, key: string) {
    return pairs
      .filter((pair) => pairApplies(pair, roleId))
      .flatMap(({ refs: [a, b] }) => (refKey(a) === key ? [refKey(b)] : refKey(b) === key ? [refKey(a)] : []))
  }

  function poolFor(roleId: string): Ref[] {
    const rule = spec.roles.find((r) => r.roleId === roleId)
    if (rule?.pool.kind === 'explicit') return rule.pool.refs
    return roster.candidates[roleId] ?? []
  }

  function absent(key: string, date: string) {
    return roster.absences.some((a) => a.key === key && a.from <= date && date <= a.to)
  }

  function nameOf(ref: Ref) {
    if ('label' in ref) return ref.label
    return roster.names[refKey(ref)] ?? '?'
  }

  function count(roleId: string, date: string, ref: Ref) {
    const key = refKey(ref)
    ;(state.lastDate[roleId] ??= {})[key] = date
    const counts = (state.counts[roleId] ??= {})
    counts[key] = (counts[key] ?? 0) + 1
  }

  function record(roleId: string, date: string, ref: Ref) {
    count(roleId, date, ref)
    table.push({ roleId, date, value: nameOf(ref), ref })
  }

  for (const date of calendar.dates) {
    if (skip.has(date)) continue
    const dayRefs = new Map<string, string[]>()
    const sharesDay = (rule: RuleSpec['roles'][number], other: string) =>
      !rule.allowSameDayWith.includes(other) && offsetOf(other) === offsetOf(rule.roleId)
    const servingWith = (rule: RuleSpec['roles'][number], pairs: Pair[], key: string) =>
      partners(pairs, rule.roleId, key).some((partner) =>
        (dayRefs.get(partner) ?? []).some(
          (r) => offsetOf(r) === offsetOf(rule.roleId) && pairs.some((p) => pairApplies(p, r)),
        ),
      )
    for (const rule of spec.roles) {
      const exception = spec.exceptions.find((e) => e.date === date && (!e.roleIds || e.roleIds.includes(rule.roleId)))
      if (exception) {
        if (exception.action === 'value' && exception.value)
          table.push({ roleId: rule.roleId, date, value: exception.value })
        continue
      }
      if (calendar.only?.[date] && !calendar.only[date].includes(rule.roleId)) continue
      const actual = shiftDate(date, offsetOf(rule.roleId))
      if (rule.skipLunarHolidays && LUNAR_HOLIDAYS.has(actual)) continue
      const calendarHit = rule.calendarRules.find((c) => matchesRRule(c.rrule, actual))
      if (calendarHit) {
        if (calendarHit.value) table.push({ roleId: rule.roleId, date, value: calendarHit.value })
        if (!calendarHit.advance) continue
      }
      if (rule.method === 'manual') continue

      const pool = poolFor(rule.roleId)
      const held = fixed[`${rule.roleId}|${date}`]
      if (held) {
        if (held.value) table.push({ roleId: rule.roleId, date, value: held.value, ref: held.ref, fixed: true })
        if (held.ref) {
          count(rule.roleId, date, held.ref)
          const key = refKey(held.ref)
          dayRefs.set(key, [...(dayRefs.get(key) ?? []), rule.roleId])
          const index = pool.findIndex((r) => refKey(r) === key)
          if (index >= 0) usedIndex.set(`${rule.roleId}|${date}`, index)
        }
        if (rule.method === 'rotation' && pool.length) {
          state.rotation[rule.roleId] = ((state.rotation[rule.roleId] ?? 0) + 1) % pool.length
        }
        continue
      }

      if (pool.length === 0 && rule.method !== 'derived') {
        warnings.push({ roleId: rule.roleId, date, message: '후보가 없어요' })
        continue
      }

      let picked: Ref | null = null
      if (rule.method === 'fixed') {
        picked = pool[0]
      } else if (rule.method === 'rotation') {
        const n = pool.length
        const ahead = new Set((state.ahead![rule.roleId] ?? []).filter((i) => i < n))
        const monthly = new Set(rule.oncePerMonth.map(refKey))
        const busy = (ref: Ref) => {
          const key = refKey(ref)
          if ('person' in ref && (dayRefs.get(key) ?? []).some((r) => sharesDay(rule, r))) return true
          if (servingWith(rule, spec.apart, key)) return true
          const last = state.lastDate[rule.roleId]?.[key]
          return monthly.has(key) && !!last && last.slice(0, 7) === actual.slice(0, 7)
        }
        function preferredNext(from: number) {
          for (let step = 1; step < n; step++) {
            const at = (from + step) % n
            if (ahead.has(at)) continue
            const candidate = pool[at]
            if (absent(refKey(candidate), date) || busy(candidate)) continue
            return servingWith(rule, spec.together, refKey(candidate)) ? at : -1
          }
          return -1
        }
        let index = state.rotation[rule.roleId] ?? 0
        let held = -1
        for (let tries = 0; tries < n * 2 && !picked; tries++, index++) {
          const at = index % n
          if (ahead.has(at)) {
            if (held < 0) ahead.delete(at)
            continue
          }
          const candidate = pool[at]
          if (absent(refKey(candidate), date)) {
            warnings.push({ roleId: rule.roleId, date, message: `${nameOf(candidate)} 부재로 건너뜀` })
            continue
          }
          if (busy(candidate)) {
            if (held < 0) held = at
            continue
          }
          picked = candidate
          if (held < 0 && !servingWith(rule, spec.together, refKey(candidate))) {
            const next = preferredNext(at)
            if (next >= 0) {
              held = at
              picked = pool[next]
              index = next
            }
          }
          usedIndex.set(`${rule.roleId}|${date}`, index % n)
          if (held >= 0) {
            ahead.add(index % n)
            warnings.push({
              roleId: rule.roleId,
              date,
              message: `${nameOf(pool[held])} 조건에 걸려 다음 차례로 미룸`,
            })
          }
        }
        state.rotation[rule.roleId] = held >= 0 ? held : index % n
        state.ahead![rule.roleId] = [...ahead]
      } else if (rule.method === 'derived' && rule.derivedFrom) {
        const base = usedIndex.get(`${rule.derivedFrom.roleId}|${date}`)
        const basePool = poolFor(rule.derivedFrom.roleId)
        if (base === undefined || basePool.length === 0) {
          warnings.push({ roleId: rule.roleId, date, message: '기준 역할 배정이 없어요' })
          continue
        }
        const n = basePool.length
        picked = basePool[(((base + rule.derivedFrom.offset) % n) + n) % n]
      } else if (rule.method === 'balanced') {
        const last = state.lastDate[rule.roleId] ?? {}
        const counts = state.counts[rule.roleId] ?? {}
        const options = pool
          .filter((ref) => !absent(refKey(ref), date))
          .filter((ref) => {
            const prev = last[refKey(ref)]
            return !prev || daysBetween(prev, date) >= rule.minGapWeeks * 7
          })
          .filter((ref) => !(dayRefs.get(refKey(ref)) ?? []).some((r) => sharesDay(rule, r)))
          .filter((ref) => !servingWith(rule, spec.apart, refKey(ref)))
          .sort((a, b) => {
            const ka = refKey(a)
            const kb = refKey(b)
            const byCount = (counts[ka] ?? 0) - (counts[kb] ?? 0)
            if (byCount !== 0) return byCount
            const la = last[ka] ?? ''
            const lb = last[kb] ?? ''
            if (la !== lb) return la < lb ? -1 : 1
            return hash(`${seed}|${date}|${rule.roleId}|${ka}`) - hash(`${seed}|${date}|${rule.roleId}|${kb}`)
          })
        picked = options[0] ?? null
        if (!picked) warnings.push({ roleId: rule.roleId, date, message: '조건을 지키는 후보가 없어 비워 뒀어요' })
      }

      if (!picked) continue
      const key = refKey(picked)
      const already = dayRefs.get(key) ?? []
      if ('person' in picked && already.some((r) => sharesDay(rule, r))) {
        warnings.push({ roleId: rule.roleId, date, message: `${nameOf(picked)} 같은 날 겸직` })
      }
      dayRefs.set(key, [...already, rule.roleId])
      record(rule.roleId, date, picked)
    }
  }

  return { table, warnings, carryOut: state }
}
