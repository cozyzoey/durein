import { createServerFn } from '@tanstack/react-start'

import { formData } from '@durein/platform/form-data'
import { createClient } from '@durein/platform/supabase/server'

export const updateDisplayName = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data: form }) => {
    const name = String(form.get('display_name') ?? '')
      .trim()
      .slice(0, 40)
    if (!name) return { ok: false, message: '이름을 입력해 주세요.' }
    const supabase = createClient()
    const { data } = await supabase.auth.getClaims()
    if (!data?.claims?.sub) return { ok: false, message: '로그인이 필요해요.' }
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: name, updated_at: new Date().toISOString() })
      .eq('id', data.claims.sub)
    if (error) return { ok: false, message: '저장하지 못했어요.' }
    return { ok: true, message: '저장했어요.' }
  })

export const claimFirstAdmin = createServerFn({ method: 'POST' }).handler(async () => {
  await createClient().rpc('claim_first_admin')
})
