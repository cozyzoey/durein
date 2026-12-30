import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { PickerOption } from '@durein/ui/entity-picker'

import { describeNamesake, describePerson, sharedNames } from '../model/person'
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
    people: { name: string; title: string | null } | null
  }[]
}

export type Unit = {
  id: string
  kind: UnitKind
  parent_id: string | null
  name: string
  members: { id: string; personId: string; name: string; leader: boolean; hint?: string }[]
}

type PersonRow = { id: string; name: string; title: string | null }

export type UnitCandidate = PickerOption & { shared?: boolean }

export async function loadUnits(supabase: SupabaseClient, today: string) {
  const [units, people] = await Promise.all([
    supabase
      .from('units')
      .select(
        'id, kind, parent_id, unit_names(name, valid_from), unit_members(id, person_id, valid_from, valid_to, is_leader, people(name, title))',
      )
      .or(`active_to.is.null,active_to.gte.${today}`)
      .order('kind')
      .order('sort')
      .order('created_at'),
    supabase.from('people').select('id, name, title').eq('active', true).order('name').limit(1000),
  ])
  if (units.error || people.error) throw new Error('팀·부서 목록을 불러오지 못했어요.')
  const found = units.data as unknown as UnitRow[]
  const active = people.data as PersonRow[]
  const rows = found.map(({ id, kind, parent_id, unit_names, unit_members }) => ({
    id,
    kind,
    parent_id,
    name: currentName(unit_names, today),
    members: unit_members.filter((member) => activeOn(member, today)),
  }))
  const shared = sharedNames([
    ...active,
    ...rows.flatMap(({ members }) => members.map((m) => ({ id: m.person_id, name: m.people?.name ?? '' }))),
  ])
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
        hint:
          person && shared.has(person.name)
            ? describeNamesake({
                title: person.title,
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
    people: active.map(({ id, name, title }): UnitCandidate => {
      const person = { title, units: unitsOf(id) }
      return shared.has(name)
        ? { key: id, name, hint: describeNamesake(person), shared: true }
        : { key: id, name, hint: describePerson(person) || undefined }
    }),
  }
}
