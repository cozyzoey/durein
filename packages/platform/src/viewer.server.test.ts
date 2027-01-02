import { describe, expect, it, vi } from 'vitest'

import { canEdit } from './viewer'
import { readViewer } from './viewer.server'

vi.mock('@tanstack/react-start/server-only', () => ({}))
vi.mock('./supabase/server', () => ({ createClient: vi.fn(), createPublicClient: vi.fn() }))

function read(
  profile: { display_name: string; role: string } | null,
  rows: { module: string; role: string }[] = [{ module: 'sample', role: 'writer' }],
) {
  const members = { data: rows }
  const supabase = {
    auth: { getClaims: async () => ({ data: { claims: { sub: 'user' } } }) },
    from: (table: string) => ({
      select: () => ({
        eq: () => (table === 'profiles' ? { maybeSingle: async () => ({ data: profile }) } : Promise.resolve(members)),
      }),
    }),
  }
  return readViewer(supabase as unknown as Parameters<typeof readViewer>[0])
}

describe('로그인한 사람의 메뉴 역할', () => {
  it('교인은 따로 받은 메뉴 역할을 쓴다', async () => {
    expect((await read({ display_name: '', role: 'reader' })).moduleRoles).toEqual({ sample: ['writer'] })
  })

  it.each([
    ['승인 대기면', { display_name: '', role: 'pending' }],
    ['거절됐으면', { display_name: '', role: 'rejected' }],
    ['프로필을 읽지 못하면', null],
  ])('%s 메뉴 역할이 없다', async (_title, profile) => {
    expect((await read(profile)).moduleRoles).toEqual({})
  })

  it('관리자와 편집자는 계정의 요약값이 아니라 기능별 역할로 정한다', async () => {
    const summaryOnly = await read({ display_name: '', role: 'admin' }, [])
    expect([summaryOnly.isAdmin, canEdit(summaryOnly, 'serving')]).toEqual([false, false])
    const given = [
      { module: 'accounts', role: 'admin' },
      { module: 'serving', role: 'editor' },
    ]
    const viewer = await read({ display_name: '', role: 'admin' }, given)
    expect([viewer.isAdmin, canEdit(viewer, 'serving'), canEdit(viewer, 'volunteer')]).toEqual([true, true, false])
    expect((await read({ display_name: '', role: 'rejected' }, given)).isAdmin).toBe(false)
  })
})
