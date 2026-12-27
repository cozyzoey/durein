import type { Ref } from '@/entities/rule-spec/model/schema'

export function refColumns(ref: Ref | undefined) {
  if (!ref || 'label' in ref) return { person_ids: [], unit_id: null }
  return 'person' in ref ? { person_ids: [ref.person], unit_id: null } : { person_ids: [], unit_id: ref.unit }
}
