import type { Database } from '@durein/platform/database.types'

export type Note = Database['public']['Tables']['sample_notes']['Row']

export const TITLE_MAX = 100

export function parseNote(data: FormData) {
  const title = String(data.get('title') ?? '').trim()
  const body = String(data.get('body') ?? '').trim()
  if (!title) return { error: '제목을 적어 주세요.' }
  if (title.length > TITLE_MAX) return { error: `제목은 ${TITLE_MAX}자까지 적을 수 있어요.` }
  return { note: { title, body } }
}
