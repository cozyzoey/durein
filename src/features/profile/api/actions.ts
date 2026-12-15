'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/shared/lib/supabase/server'

export async function updateDisplayName(_: unknown, formData: FormData) {
  const name = String(formData.get('display_name') ?? '').trim().slice(0, 40)
  if (!name) return { ok: false, message: '이름을 입력해 주세요.' }
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims?.sub) return { ok: false, message: '로그인이 필요해요.' }
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: name, updated_at: new Date().toISOString() })
    .eq('id', data.claims.sub)
  if (error) return { ok: false, message: '저장하지 못했어요.' }
  revalidatePath('/', 'layout')
  return { ok: true, message: '저장했어요.' }
}

export async function claimFirstAdmin() {
  const supabase = await createClient()
  await supabase.rpc('claim_first_admin')
  revalidatePath('/', 'layout')
}
