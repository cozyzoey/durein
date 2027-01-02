import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { saveMemberStatus } from './save-member-status'

type Reply = { status: number; body: unknown } | 'offline'

const SAVED_AT = '2026-12-29T12:00:00.123456+00:00'
const SAVED: Reply = { status: 200, body: SAVED_AT }
const FORBIDDEN: Reply = { status: 403, body: { code: '42501', message: 'forbidden' } }
const FAILED = '저장하지 못했어요. 다시 눌러 주세요.'
const UNCONFIRMED = '바뀌었는지 확인하지 못했어요. 새로고침해 계정을 확인해 주세요.'

function rows(...body: { role: string }[]): Reply {
  return { status: 200, body }
}

const STALE: Reply = { status: 409, body: { code: 'PT409', message: 'member role changed' } }
const CHANGED = '그사이 계정이 바뀌어 저장하지 않았어요. 지금 이름과 권한을 확인해 주세요.'

function save(write: Reply, read: Reply, undoing = false) {
  async function reply(input: RequestInfo | URL) {
    const url = input instanceof Request ? input.url : String(input)
    const answer = url.includes('/rpc/') ? write : read
    if (answer === 'offline') throw new TypeError('fetch failed')
    return new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'content-type': 'application/json' },
    })
  }
  const supabase = createClient('http://localhost:1', 'test-key', { global: { fetch: reply }, db: { retry: false } })
  return saveMemberStatus(supabase, 'member', 'reader', 'pending', SAVED_AT, undoing)
}

describe('계정 상태 저장 결과', () => {
  it('저장한 권한이 확인되면 성공이다', async () => {
    expect(await save(SAVED, rows({ role: 'reader' }))).toMatchObject({ ok: true, savedAt: SAVED_AT })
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

  it('저장 응답이 끊기면 권한이 그대로일 때만 실패로 알리고, 바뀌었으면 누가 바꿨는지 몰라 확인을 부탁한다', async () => {
    expect(await save('offline', rows({ role: 'pending' }))).toEqual({ ok: false, message: FAILED })
    for (const read of [rows({ role: 'reader' }), rows({ role: 'editor' }), 'offline' as const]) {
      expect(await save('offline', read)).toEqual({ ok: false, message: UNCONFIRMED })
    }
  })

  it('지워진 계정은 계정이 없다고 알린다', async () => {
    expect(await save(SAVED, rows())).toEqual({ ok: false, message: '지워진 계정이라 저장하지 못했어요.' })
  })
})

describe('화면에서 본 권한과 지금 권한이 다를 때', () => {
  it('되돌리기는 되돌리지 않았다고 알린다', async () => {
    expect(await save(STALE, rows({ role: 'pending' }), true)).toEqual({
      ok: false,
      message: '그사이 계정이 바뀌어 되돌리지 않았어요. 지금 이름과 권한을 확인해 주세요.',
    })
  })

  it.each([
    ['다른 상태면', rows({ role: 'rejected' }), CHANGED],
    ['이미 고른 상태여도', rows({ role: 'reader' }), CHANGED],
    ['지금 권한을 읽지 못해도', 'offline' as const, CHANGED],
    ['계정이 지워졌으면', rows(), '지워진 계정이라 저장하지 못했어요.'],
  ])('%s 저장했다고 하지 않는다', async (_title, read, message) => {
    expect(await save(STALE, read)).toEqual({ ok: false, message })
  })
})

describe('부르는 DB 함수', () => {
  async function calledBy(role: 'reader' | 'editor' | 'rejected', seen: 'pending' | 'editor', undoing: boolean) {
    let called: unknown
    const supabase = createClient('http://localhost:1', 'test-key', {
      global: {
        fetch: async (input, init) => {
          const name = String(input).split('/rpc/')[1]
          if (name) called = { name, ...JSON.parse(String(init?.body)) }
          return new Response(JSON.stringify(name ? SAVED_AT : { role }), {
            headers: { 'content-type': 'application/json' },
          })
        },
      },
    })
    await saveMemberStatus(supabase, 'member', role, seen, null, undoing)
    return called
  }

  it('승인과 거절은 상태만 바꾼다', async () => {
    const name = 'admin_set_member_status'
    expect(await calledBy('reader', 'pending', false)).toMatchObject({ name, p_from: 'pending', p_to: 'approved' })
    expect(await calledBy('rejected', 'editor', false)).toMatchObject({ name, p_from: 'approved', p_to: 'rejected' })
  })

  it('승인 대기로 바꾼 것을 되돌리면 비워진 역할까지 복원한다', async () => {
    const name = 'admin_change_member_role'
    expect(await calledBy('editor', 'pending', true)).toMatchObject({ name, p_from: 'pending', p_to: 'editor' })
  })
})
