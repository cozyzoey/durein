import type { AppRole } from '@durein/platform/viewer'

export type MemberStatus = 'pending' | 'approved' | 'rejected'

export function statusOf({ role }: { role: AppRole }): MemberStatus {
  return role === 'pending' || role === 'rejected' ? role : 'approved'
}

export const STATUS_DONE: Record<MemberStatus, string> = {
  pending: '승인 대기로 되돌렸어요',
  approved: '승인했어요',
  rejected: '거절했어요',
}

export const STATUS_UNDONE: Record<MemberStatus, string> = {
  pending: '승인 대기로 되돌렸어요',
  approved: '승인한 상태로 되돌렸어요',
  rejected: '거절한 상태로 되돌렸어요',
}

export const STATUS_UNCONFIRMED = '바뀌었는지 확인하지 못했어요. 새로고침해 계정을 확인해 주세요.'
export const ROLE_UNCONFIRMED = '권한이 바뀌었는지 확인하지 못했어요. 새로고침해 권한을 확인해 주세요.'
