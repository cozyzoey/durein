export type BoardId = 'serving' | 'volunteer'

export const BOARD_IDS: BoardId[] = ['serving', 'volunteer']

export const BOARD_LABELS: Record<BoardId, string> = {
  serving: '섬김표',
  volunteer: '봉사표',
}

export const DUTY_LABELS: Record<BoardId, string> = {
  serving: '섬김',
  volunteer: '봉사',
}

export function isBoardId(value: unknown): value is BoardId {
  return value === 'serving' || value === 'volunteer'
}

export type DutyRole = {
  id: string
  board_id: BoardId
  name: string
  group_name: string
  day_offset: number
  bulletin_week_offset: number
  scheduled: boolean
  sort: number
  valid_from: string | null
  valid_to: string | null
}

export type DutyDate = {
  board_id: BoardId
  date: string
  status: 'draft' | 'published'
  label: string | null
  skip: boolean
  published_at: string | null
}

export type DutyAssignment = {
  id: string
  role_id: string
  date: string
  value: string
  person_ids: string[]
  unit_id: string | null
  original_unit_id: string | null
  actual_date: string | null
  out_of_pool: boolean
  updated_at: string
}

export type Candidate = { name: string; hint?: string } & Partial<Pick<DutyAssignment, 'person_ids' | 'unit_id'>>

export type AssignmentChange = {
  id: number
  changed_at: string
  board_id: BoardId
  role_id: string | null
  role_name: string
  date: string
  op: 'insert' | 'update' | 'delete'
  old_value: string | null
  new_value: string | null
  source: string
  change_set_id: string | null
  reason: string | null
  changed_by_name: string | null
  was_published: boolean
}

export const SOURCE_LABELS: Record<string, string> = {
  manual: '직접 수정',
  swap: '맞바꾸기',
  revert: '되돌리기',
  import: '가져오기',
  rule: '규칙 적용',
  ai: 'AI 적용',
}

export function cellKey(roleId: string, date: string) {
  return `${roleId}|${date}`
}

export function roleActiveOn(role: Pick<DutyRole, 'valid_from' | 'valid_to'>, date: string) {
  return (!role.valid_from || role.valid_from <= date) && (!role.valid_to || role.valid_to >= date)
}
