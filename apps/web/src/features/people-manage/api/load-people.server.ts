import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import { shortRoleName } from '@/entities/duty/model/grid'
import { roleActiveOn } from '@/entities/duty/model/types'
import { listActiveCandidates } from '@/features/pool-manage/api/load-pools.server'

import { type DutyChoice, orderNamesakes, type Person, type UnitChoice } from '../model/person'
import { activeOn, byKindAndName, currentName, type UnitKind, type UnitName } from '../model/unit'

type UnitRow = {
  id: string
  kind: UnitKind
  unit_names: UnitName[]
  unit_members: { id: string; person_id: string; valid_from: string; valid_to: string | null; is_leader: boolean }[]
}

export async function loadPeople(supabase: SupabaseClient, today: string) {
  const [people, units, roles] = await Promise.all([
    supabase
      .from('people')
      .select('id, name, title, active, created_at')
      .order('name')
      .order('created_at')
      .order('id')
      .limit(1000),
    supabase
      .from('units')
      .select('id, kind, unit_names(name, valid_from), unit_members(id, person_id, valid_from, valid_to, is_leader)')
      .or(`active_to.is.null,active_to.gte.${today}`),
    listRoles(supabase, 'serving'),
  ])
  if (people.error || units.error) throw new Error('사람 목록을 불러오지 못했어요.')

  const duties: DutyChoice[] = roles
    .filter((role) => roleActiveOn(role, today))
    .map((role) => {
      const name = shortRoleName(role)
      return { id: role.id, group: role.group_name, name, label: [role.group_name, name].filter(Boolean).join(' ') }
    })
  const candidates = await listActiveCandidates(
    supabase,
    duties.map((duty) => duty.id),
    today,
  )

  const rows = (people.data as (Pick<Person, 'id' | 'name' | 'title' | 'active'> & { created_at: string })[]).sort(
    (a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }),
  )
  const orders = orderNamesakes(rows)
  const byId = new Map<string, Person>(
    rows.map(({ id, name, title, active }) => [
      id,
      { id, name, title, active, order: orders.get(id), units: [], duties: [] },
    ]),
  )
  const choices: UnitChoice[] = []
  for (const { id: unitId, kind, unit_names, unit_members } of units.data as unknown as UnitRow[]) {
    const name = currentName(unit_names, today)
    choices.push({ id: unitId, kind, name })
    for (const member of unit_members) {
      if (!activeOn(member, today)) continue
      byId.get(member.person_id)?.units.push({ id: member.id, unitId, name, kind, leader: member.is_leader })
    }
  }
  for (const person of byId.values()) person.units.sort(byKindAndName)
  for (const duty of duties) {
    for (const { id, role_id, person_id } of candidates) {
      if (person_id && role_id === duty.id) {
        byId.get(person_id)?.duties.push({ id, roleId: duty.id, name: duty.label })
      }
    }
  }
  return { today, people: [...byId.values()], units: choices.sort(byKindAndName), duties }
}
