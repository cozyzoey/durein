import type { Feature } from '@/shared/config/features'
import type { Change } from '@/shared/lib/use-row-saves'

import { setFeatureRole } from '../api/actions'
import { type Member, memberLabel } from './member'
import { ROLE_UNCONFIRMED } from './member-status'

export function roleChange(member: Member, feature: Feature, role: string, on: boolean): Change {
  const title = `${memberLabel(member)} · ${feature.name} ${feature.roles[role]}`
  function change(next: boolean, done: string): Change {
    return {
      key: 'role',
      voids: 'status',
      cell: '권한',
      save: (undoing) =>
        setFeatureRole({
          data: {
            userId: member.id,
            feature: feature.id,
            role,
            on: next,
            seenAt: undoing?.savedAt ?? member.updated_at,
            undoing: !!undoing,
          },
        }),
      done: `${title} ${done}`,
      unsure: ROLE_UNCONFIRMED,
    }
  }
  return { ...change(on, on ? '추가했어요' : '뺐어요'), undo: change(!on, '되돌렸어요') }
}
