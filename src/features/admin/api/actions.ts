'use server'

import { revalidatePath } from 'next/cache'

import type { AppRole } from '@/entities/viewer/model/types'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { createClient } from '@/shared/lib/supabase/server'

const ROLES: AppRole[] = ['pending', 'editor', 'admin']
const STATUSES = ['new', 'reviewing', 'planned', 'done', 'hold']

export async function setMemberRole(formData: FormData) {
  const viewer = await getViewer()
  if (!viewer.isAdmin) return
  const role = String(formData.get('role')) as AppRole
  if (!ROLES.includes(role)) return
  const supabase = await createClient()
  await supabase.rpc('admin_set_member_role', { p_user_id: String(formData.get('id')), p_role: role })
  revalidatePath('/settings/members')
}

export async function updateFeedback(formData: FormData) {
  const viewer = await getViewer()
  if (!viewer.isAdmin) return
  const status = String(formData.get('status'))
  if (!STATUSES.includes(status)) return
  const tags = String(formData.get('tags') ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10)
  const supabase = await createClient()
  await supabase
    .from('feedback')
    .update({ status, tags, admin_note: String(formData.get('admin_note') ?? '').slice(0, 2000) || null })
    .eq('id', String(formData.get('id')))
  revalidatePath('/settings/feedback')
}
