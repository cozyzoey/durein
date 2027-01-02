import { createClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'

import { saveFeatureRole } from './save-feature-role'

const SEEN_AT = '2026-12-29T12:00:00.123456+00:00'
const SAVED_AT = '2026-12-29T12:00:01.123456+00:00'

async function save(reply: { status: number; body: unknown } | 'offline', undoing = false) {
  const calls: unknown[] = []
  const supabase = createClient('http://localhost:1', 'test-key', {
    global: {
      fetch: async (input, init) => {
        calls.push({ name: String(input).split('/rpc/')[1], ...JSON.parse(String(init?.body)) })
        if (reply === 'offline') throw new TypeError('fetch failed')
        return new Response(JSON.stringify(reply.body), {
          status: reply.status,
          headers: { 'content-type': 'application/json' },
        })
      },
    },
  })
  const input = { userId: 'member', feature: 'accounts', role: 'admin', on: false, seenAt: SEEN_AT, undoing }
  return { result: await saveFeatureRole(supabase, input), calls }
}

it('화면에서 본 시각을 역할과 함께 한 번에 보낸다', async () => {
  const { result, calls } = await save({ status: 200, body: SAVED_AT })
  expect(result).toMatchObject({ ok: true, savedAt: SAVED_AT })
  expect(calls).toEqual([
    {
      name: 'admin_set_module_role',
      p_user_id: 'member',
      p_module: 'accounts',
      p_role: 'admin',
      p_on: false,
      p_saved_at: SEEN_AT,
    },
  ])
})

it.each([
  ['그사이 바뀌었으면', { status: 409, body: { code: 'PT409', message: 'changed' } }, false, '저장하지 않았어요'],
  ['되돌릴 때 바뀌었으면', { status: 409, body: { code: 'PT409', message: 'changed' } }, true, '되돌리지 않았어요'],
  ['응답이 끊기면', 'offline' as const, false, '확인하지 못했어요'],
  ['DB가 까닭을 알려 주면', { status: 400, body: { code: '22023', message: '없는 계정이에요' } }, false, '없는 계정'],
])('%s 성공했다고 하지 않는다', async (_title, reply, undoing, message) => {
  const { result } = await save(reply, undoing)
  expect(result.ok).toBe(false)
  expect(result.message).toContain(message)
})
