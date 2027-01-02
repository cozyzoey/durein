export type AppRole = 'pending' | 'reader' | 'editor' | 'admin' | 'rejected'

export type Viewer = {
  userId: string | null
  email: string | null
  displayName: string
  role: AppRole | null
  isAdmin: boolean
  moduleRoles: Record<string, string[]>
}

export const ANONYMOUS: Viewer = {
  userId: null,
  email: null,
  displayName: '',
  role: null,
  isAdmin: false,
  moduleRoles: {},
}

export type EditFeature = 'serving' | 'volunteer' | 'people' | 'bulletin'

export function canEdit(viewer: Pick<Viewer, 'moduleRoles'>, feature: EditFeature) {
  return viewer.moduleRoles[feature]?.includes('editor') ?? false
}

export const ROLE_LABELS: Record<AppRole, string> = {
  pending: '승인 대기',
  reader: '교인',
  editor: '편집자',
  admin: '관리자',
  rejected: '거절됨',
}
