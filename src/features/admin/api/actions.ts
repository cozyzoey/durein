import { createServerFn } from '@tanstack/react-start'

import { requireAdmin } from '@/entities/viewer/api/viewer.server'
import type { AppRole } from '@/entities/viewer/model/types'
import { formData } from '@/shared/lib/form-data'

const ROLES: AppRole[] = ['pending', 'editor', 'admin']
const STATUSES = ['new', 'reviewing', 'planned', 'done', 'hold']

export const setMemberRole = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const role = String(data.get('role')) as AppRole
    if (!ROLES.includes(role)) return
    await supabase.rpc('admin_set_member_role', { p_user_id: String(data.get('id')), p_role: role })
  })

export const updateFeedback = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const status = String(data.get('status'))
    if (!STATUSES.includes(status)) return
    const tags = String(data.get('tags') ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10)
    await supabase
      .from('feedback')
      .update({ status, tags, admin_note: String(data.get('admin_note') ?? '').slice(0, 2000) || null })
      .eq('id', String(data.get('id')))
  })
