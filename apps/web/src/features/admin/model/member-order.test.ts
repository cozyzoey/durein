import { describe, expect, it } from 'vitest'

import type { Member } from './member'
import { findMembers, firstOrder, keepOrder } from './member-order'

function member(id: string, role: Member['role'], name = '', day = 1): Member {
  const created_at = `2026-12-0${day}T00:00:00+00:00`
  return {
    id,
    role,
    display_name: name,
    email: `${id}@example.com`,
    person_id: null,
    created_at,
    updated_at: created_at,
  }
}

const MEMBERS = [
  member('old', 'pending', '', 1),
  member('na', 'editor', '나무'),
  member('blank', 'editor'),
  member('new', 'pending', '', 3),
  member('ga', 'admin', '가람'),
  member('no', 'rejected', '다래', 2),
  member('na2', 'reader', '나비'),
  member('no2', 'rejected', '가지', 4),
]
const ORDER = { waiting: ['new', 'old'], accounts: ['ga', 'na', 'na2', 'blank'], rejected: ['no2', 'no'] }

describe('계정 순서', () => {
  it('승인 대기와 거절됨은 최근 가입 순, 계정은 이름 순이고 이름 없는 계정은 뒤에 온다', () => {
    expect(firstOrder(MEMBERS)).toEqual(ORDER)
  })

  it('권한이나 이름이 바뀌어도 자리는 그대로다', () => {
    const changed = MEMBERS.map((m) => {
      if (m.id === 'new') return { ...m, role: 'editor' as const, display_name: '가가' }
      if (m.id === 'old') return { ...m, role: 'rejected' as const }
      if (m.id === 'no') return { ...m, role: 'reader' as const }
      return m.id === 'ga' ? { ...m, role: 'pending' as const } : m
    })
    expect(keepOrder(ORDER, changed)).toBe(ORDER)
  })

  it('그사이 가입한 계정은 승인 대기 끝에 넣어 있던 줄을 밀지 않고 지워진 계정은 뺀다', () => {
    const later = [...MEMBERS.filter((m) => m.id !== 'na'), member('later', 'pending', '', 5)]
    expect(keepOrder(ORDER, later)).toEqual({
      waiting: ['new', 'old', 'later'],
      accounts: ['ga', 'na2', 'blank'],
      rejected: ['no2', 'no'],
    })
  })
})

describe('계정 찾기', () => {
  it('이름이나 이메일의 일부로 찾고 대소문자와 앞뒤 빈칸을 가리지 않는다', () => {
    expect(findMembers(MEMBERS, '람')).toEqual(new Set(['ga']))
    expect(findMembers(MEMBERS, ' NEW@ ')).toEqual(new Set(['new']))
    expect(findMembers(MEMBERS, '  ')).toBeNull()
  })
})
