import type { UnitKind } from './unit'

export type PersonUnit = { id: string; unitId: string; name: string; kind: UnitKind; leader: boolean }

export type Person = {
  id: string
  name: string
  title: string | null
  active: boolean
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
