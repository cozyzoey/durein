import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { saveMemberRole, undoMemberRole } from './save-member-role'

type Reply = { status: number; body: unknown } | 'offline'

const SAVED: Reply = { status: 200, body: null }
const FORBIDDEN: Reply = { status: 403, body: { code: '42501', message: 'forbidden' } }
const FAILED = '권한을 바꾸지 못했어요.'
const UNCONFIRMED = '바뀌었는지 확인하지 못했어요. 새로고침해 권한을 확인해 주세요.'

function rows(...body: { role: string }[]): Reply {
  return { status: 200, body }
}

function connect(write: Reply, read: Reply) {
  const writes: string[] = []
  async function reply(input: RequestInfo | URL) {
    const url = input instanceof Request ? input.url : String(input)
    const writing = url.includes('/rpc/admin_set_member_role')
    if (writing) writes.push(url)
    const answer = writing ? write : read
    if (answer === 'offline') throw new TypeError('fetch failed')
    return new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'content-type': 'application/json' },
    })
  }
  const supabase = createClient('http://localhost:1', 'test-key', { global: { fetch: reply }, db: { retry: false } })
  return { supabase, writes }
}

function save(write: Reply, read: Reply) {
  return saveMemberRole(connect(write, read).supabase, 'member', 'admin')
}

describe('계정 권한 저장 결과', () => {
  it('저장한 권한이 확인되면 성공이다', async () => {
    expect((await save(SAVED, rows({ role: 'admin' }))).ok).toBe(true)
  })

  it.each([
    ['거절', FORBIDDEN],
    ['끊김', 'offline' as const],
  ])('저장한 뒤 확인만 실패하면(%s) 저장에 실패했다고 하지 않는다', async (_title, read) => {
    expect(await save(SAVED, read)).toEqual({ ok: false, message: UNCONFIRMED })
  })

  it('저장이 거절되면 확인 결과와 상관없이 저장 실패다', async () => {
    expect(await save(FORBIDDEN, rows({ role: 'pending' }))).toEqual({ ok: false, message: FAILED })
    expect(await save(FORBIDDEN, FORBIDDEN)).toEqual({ ok: false, message: FAILED })
  })

  it('저장 응답이 끊기면 다시 읽은 권한으로 정한다', async () => {
    expect((await save('offline', rows({ role: 'admin' }))).ok).toBe(true)
    expect(await save('offline', rows({ role: 'pending' }))).toEqual({ ok: false, message: FAILED })
    expect(await save('offline', 'offline')).toEqual({ ok: false, message: UNCONFIRMED })
  })

  it('지워진 계정은 계정이 없다고 알린다', async () => {
    expect(await save(SAVED, rows())).toEqual({ ok: false, message: '지워진 계정이라 권한을 바꾸지 못했어요.' })
  })
})

describe('권한 되돌리기', () => {
  it('내가 바꾼 권한이 그대로면 이전 권한을 저장한다', async () => {
    const { supabase, writes } = connect(SAVED, rows({ role: 'editor' }))
    expect((await undoMemberRole(supabase, 'member', 'editor', 'editor')).ok).toBe(true)
    expect(writes).toHaveLength(1)
  })

  it.each([
    ['그사이 다른 권한으로 바뀌었으면', rows({ role: 'pending' }), '그사이 권한이 다시 바뀌어 되돌리지 않았어요.'],
    ['지금 권한을 읽지 못하면', 'offline' as const, FAILED],
    ['계정이 지워졌으면', rows(), '지워진 계정이라 권한을 바꾸지 못했어요.'],
  ])('%s 저장하지 않는다', async (_title, read, message) => {
    const { supabase, writes } = connect(SAVED, read)
    expect(await undoMemberRole(supabase, 'member', 'admin', 'editor')).toEqual({ ok: false, message })
    expect(writes).toEqual([])
  })
})
