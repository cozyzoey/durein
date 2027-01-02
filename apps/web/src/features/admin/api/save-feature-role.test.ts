import { createClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'

import { saveFeatureRole } from './save-feature-role'

function fakeDb() {
  const db = { savedAt: '0', admin: true }
  let clock = 0
  function answer(url: string, body: Record<string, unknown>) {
    if (url.includes('/rpc/admin_set_member_status')) {
      if (body.p_saved_at !== db.savedAt) return [409, { code: 'PT409', message: 'changed' }] as const
      db.savedAt = String(++clock)
      return [200, db.savedAt] as const
    }
    if (url.includes('/rpc/admin_set_module_role')) {
      db.admin = body.p_on as boolean
      db.savedAt = String(++clock)
      return [200, db.savedAt] as const
    }
    return [200, [{ role: 'admin', updated_at: db.savedAt }]] as const
  }
  const supabase = createClient('http://localhost:1', 'test-key', {
    global: {
      fetch: async (input, init) => {
        const [status, body] = answer(String(input), init?.body ? JSON.parse(String(init.body)) : {})
        return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
      },
    },
  })
  const save = (on: boolean, seenAt: string, undoing = false) =>
    saveFeatureRole(supabase, { userId: 'member', feature: 'accounts', role: 'admin', on, seenAt, undoing })
  return { db, save }
}

it('같은 화면을 본 두 관리자가 동시에 역할을 빼면 한 명만 저장되고 되돌릴 수 있다', async () => {
  const { db, save } = fakeDb()
  const results = await Promise.all([save(false, '0'), save(false, '0')])
  expect(results.map(({ ok }) => ok).sort()).toEqual([false, true])
  expect(results.find(({ ok }) => !ok)?.message).toContain('그사이 계정이 바뀌어 저장하지 않았어요')
  expect(db.admin).toBe(false)
  const savedAt = results.find(({ ok }) => ok)?.savedAt as string
  expect(await save(true, savedAt, true)).toMatchObject({ ok: true })
  expect(db.admin).toBe(true)
})
