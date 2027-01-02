import type { AppRole } from '@durein/platform/viewer'

export const TO_ROLE: Record<AppRole, string> = {
  pending: '승인 대기로',
  reader: '교인으로',
  editor: '편집자로',
  admin: '관리자로',
  rejected: '거절됨으로',
}

export const ROLE_UNCONFIRMED = '바뀌었는지 확인하지 못했어요. 새로고침해 권한을 확인해 주세요.'
