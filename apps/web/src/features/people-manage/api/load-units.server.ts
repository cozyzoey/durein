import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { PickerOption } from '@durein/ui/entity-picker'

import { describeNamesakes, describePerson } from '../model/person'
import { unitTree } from '../model/unit-tree'
import { activeOn, currentName, type UnitKind, type UnitName } from '../model/unit'

type UnitRow = {
  id: string
  kind: UnitKind
  parent_id: string | null
  unit_names: UnitName[]
  unit_members: {
    id: string
    person_id: string
    valid_from: string
    valid_to: string | null
    is_leader: boolean
    people: { name: string } | null
  }[]
}

export type Unit = {
  id: string
  kind: UnitKind
  parent_id: string | null
  name: string
  members: { id: string; personId: string; name: string; leader: boolean; hint?: string }[]
}

type PersonRow = { id: string; name: string; title: string | null; active: boolean; created_at: string }

export type UnitCandidate = PickerOption & { shared?: boolean }

export async function loadUnits(supabase: SupabaseClient, today: string) {
  const [units, people] = await Promise.all([
    supabase
      .from('units')
      .select(
        'id, kind, parent_id, unit_names(name, valid_from), unit_members(id, person_id, valid_from, valid_to, is_leader, people(name))',
      )
      .or(`active_to.is.null,active_to.gte.${today}`)
      .order('kind')
      .order('sort')
      .order('created_at'),
    supabase
      .from('people')
      .select('id, name, title, active, created_at')
      .order('name')
      .order('created_at')
      .order('id')
      .limit(1000),
  ])
  if (units.error || people.error) throw new Error('팀·부서 목록을 불러오지 못했어요.')
  const found = units.data as unknown as UnitRow[]
  const active = (people.data as PersonRow[]).filter((person) => person.active)
  const rows = found.map(({ id, kind, parent_id, unit_names, unit_members }) => ({
    id,
    kind,
    parent_id,
    name: currentName(unit_names, today),
    members: unit_members.filter((member) => activeOn(member, today)),
  }))
  const namesakes = describeNamesakes(people.data as PersonRow[])
  const joined = new Map(rows.map((unit) => [unit.id, new Set(unit.members.map((member) => member.person_id))]))
  const unitsOf = (personId: string) => rows.filter((unit) => joined.get(unit.id)?.has(personId))
  const named: Unit[] = rows.map((unit) => ({
    ...unit,
    members: unit.members
      .map(({ id, person_id, is_leader, people: person }) => ({
        id,
        personId: person_id,
        name: person?.name ?? '이름 없음',
        leader: is_leader,
        hint: namesakes.has(person_id)
          ? describePerson({
              title: namesakes.get(person_id)!,
              units: unitsOf(person_id).filter((other) => other.id !== unit.id),
            })
          : undefined,
      }))
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, 'ko', { numeric: true }) || (a.hint ?? '').localeCompare(b.hint ?? '', 'ko'),
      ),
  }))
  return {
    today,
    units: unitTree(named).map(({ unit }) => unit),
    people: active.map(({ id, name, title }): UnitCandidate => ({
      key: id,
      name,
      hint: describePerson({ title: namesakes.get(id) ?? title, units: unitsOf(id) }) || undefined,
      shared: namesakes.has(id),
    })),
  }
}
