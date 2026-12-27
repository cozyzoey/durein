import { type Ref, refKey } from '@/entities/rule-spec/model/schema'

export type Alias = { alias: string; ref: Ref; name: string }

const ALIAS_PATTERN = /\b[PU]\d{2,3}\b/g

function escape(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function buildAliases(entries: { ref: Ref; name: string }[]): Alias[] {
  const seen = new Map<string, { ref: Ref; name: string }>()
  for (const entry of entries) {
    if ('label' in entry.ref) continue
    const key = refKey(entry.ref)
    if (!seen.has(key)) seen.set(key, entry)
  }
  const sorted = [...seen.entries()].sort(([a], [b]) => a.localeCompare(b))
  const counters = { P: 0, U: 0 }
  return sorted.map(([, entry]) => {
    const prefix = 'person' in entry.ref ? 'P' : 'U'
    counters[prefix] += 1
    return { alias: `${prefix}${String(counters[prefix]).padStart(2, '0')}`, ref: entry.ref, name: entry.name }
  })
}

export function maskText(text: string, aliases: Alias[]) {
  const byName = new Map<string, string>()
  for (const a of aliases) if (a.name.trim().length >= 2 && !byName.has(a.name)) byName.set(a.name, a.alias)
  if (byName.size === 0) return text
  const names = [...byName.keys()].sort((a, b) => b.length - a.length)
  const pattern = new RegExp(names.map(escape).join('|'), 'g')
  return text.replace(pattern, (match) => byName.get(match) ?? match)
}

export function unmaskText(text: string, aliases: Alias[]) {
  const byAlias = new Map(aliases.map((a) => [a.alias, a.name]))
  return text.replace(ALIAS_PATTERN, (match) => byAlias.get(match) ?? match)
}

export function createUnmaskStream(aliases: Alias[]) {
  let pending = ''
  return {
    push(chunk: string) {
      const text = pending + chunk
      const tail = /[PU]\d{0,2}$/.exec(text)
      const cut = tail ? tail.index : text.length
      pending = text.slice(cut)
      return unmaskText(text.slice(0, cut), aliases)
    },
    flush() {
      const rest = unmaskText(pending, aliases)
      pending = ''
      return rest
    },
  }
}

export function maskRef(ref: Ref, aliases: Alias[]) {
  if ('label' in ref) return ref
  const key = refKey(ref)
  const hit = aliases.find((a) => refKey(a.ref) === key)
  return hit ? ('person' in ref ? { person: hit.alias } : { unit: hit.alias }) : ref
}

export function unmaskRef(ref: Ref, aliases: Alias[]): Ref | null {
  if ('label' in ref) return ref
  const alias = 'person' in ref ? ref.person : ref.unit
  const hit = aliases.find((a) => a.alias === alias)
  if (!hit) return null
  if ('person' in ref !== 'person' in hit.ref) return null
  return hit.ref
}
