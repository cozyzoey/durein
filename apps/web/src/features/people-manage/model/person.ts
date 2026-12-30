import type { UnitKind } from './unit'

export type PersonUnit = { id: string; unitId: string; name: string; kind: UnitKind; leader: boolean }

export type Person = {
  id: string
  name: string
  title: string | null
  active: boolean
  order?: string
  units: PersonUnit[]
  duties: { id: string; roleId: string; name: string }[]
}

export type UnitChoice = { id: string; kind: UnitKind; name: string }

export type DutyChoice = { id: string; group: string; name: string; label: string }

export function findPeople(people: Person[], query: string) {
  const term = query.trim()
  return term ? people.filter((person) => person.name.includes(term)) : people
}

export function describePerson({ title, units }: { title: string | null; units: { name: string }[] }) {
  return [title, ...units.map((unit) => unit.name)].filter(Boolean).join(' · ')
}

type Registered = { id: string; name: string; title: string | null; created_at: string }

function groupBy<T>(items: T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return [...groups.values()]
}

export function orderNamesakes(people: Registered[]) {
  const orders = new Map<string, string>()
  for (const same of groupBy(people, ({ name, title }) => JSON.stringify([name, title]))) {
    if (same.length < 2) continue
    same
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      .forEach(({ id }, index) => orders.set(id, `${index + 1}번째 등록`))
  }
  return orders
}

export function describeNamesakes(people: Registered[]) {
  const orders = orderNamesakes(people)
  return new Map(
    groupBy(people, ({ name }) => name)
      .filter((same) => same.length > 1)
      .flat()
      .map(({ id, title }) => [id, [title ?? '직분 없음', orders.get(id)].filter(Boolean).join(' · ')]),
  )
}

export function callPerson({ name, hint }: { name: string; hint?: string }) {
  return hint ? `${name}(${hint})` : name
}
