import type { Candidate, DutyAssignment } from '@/entities/duty/model/types'

type Saved = Pick<DutyAssignment, 'value' | 'person_ids' | 'unit_id'>

function isSaved({ name, person_ids, unit_id }: Candidate, saved: Saved) {
  return (
    name === saved.value &&
    (person_ids?.[0] ?? null) === (saved.person_ids[0] ?? null) &&
    (unit_id ?? null) === saved.unit_id
  )
}

export function listCandidates(pool: Candidate[], used: string[], saved?: Saved) {
  const names = new Set(pool.map(({ name }) => name))
  const all = [...pool, ...used.filter((name) => !names.has(name)).map((name): Candidate => ({ name }))]
  return all
    .map((candidate, index) => {
      const same = all.filter(({ name }) => name === candidate.name)
      if (same.length === 1) return { ...candidate, key: candidate.name, label: candidate.name, alone: true }
      const twins = same.filter(({ hint }) => hint === candidate.hint)
      const order = twins.length > 1 ? ` ${twins.indexOf(candidate) + 1}` : ''
      const label = `${candidate.name}(${candidate.hint}${order})`
      return { ...candidate, key: `${candidate.name} ${index}`, label, alone: false }
    })
    .filter((item) => !saved || (item.alone ? item.name !== saved.value : !isSaved(item, saved)))
}

export type CandidateChoice = ReturnType<typeof listCandidates>[number]

export function idsOf({ person_ids, unit_id }: Candidate) {
  return { ...(person_ids && { person_ids }), ...(unit_id && { unit_id }) }
}
