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
    const { error } = await supabase.rpc('set_my_name', { p_name: name })
    if (error?.code === '42501') return { ok: false, message: '로그인이 필요해요.' }
    if (error?.code === 'PT403') return { ok: false, message: '이 계정은 이름을 바꿀 수 없어요.' }
    if (error) return { ok: false, message: '저장하지 못했어요.' }
    return { ok: true, message: '저장했어요.' }
  })
