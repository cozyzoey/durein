import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { describePerson } from '../model/person'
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
  members: { id: string; personId: string; name: string; leader: boolean }[]
}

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
    supabase.from('people').select('id, name, title').eq('active', true).order('name').limit(1000),
  ])
  if (units.error || people.error) throw new Error('팀·부서 목록을 불러오지 못했어요.')
  const rows: Unit[] = (units.data as unknown as UnitRow[]).map(
    ({ id, kind, parent_id, unit_names, unit_members }) => ({
      id,
      kind,
      parent_id,
      name: currentName(unit_names, today),
      members: unit_members
        .filter((member) => activeOn(member, today))
        .map((m) => ({ id: m.id, personId: m.person_id, name: m.people?.name ?? '이름 없음', leader: m.is_leader }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })),
    }),
  )
  const joined = new Map(rows.map((unit) => [unit.id, new Set(unit.members.map((member) => member.personId))]))
  return {
    today,
    units: unitTree(rows).map(({ unit }) => unit),
    people: (people.data as { id: string; name: string; title: string | null }[]).map((p) => ({
      key: p.id,
      name: p.name,
      hint:
        describePerson({ title: p.title, units: rows.filter((unit) => joined.get(unit.id)?.has(p.id)) }) || undefined,
    })),
  }
}
