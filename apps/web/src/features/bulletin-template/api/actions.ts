import { createServerFn } from '@tanstack/react-start'

import { getLatestDraft, getTemplate } from '@/entities/bulletin/api/queries'
import { docSchema } from '@/entities/bulletin/model/schema'
import { templateDoc } from '@/entities/bulletin/model/template'
import { requireUnreleasedEditor } from '@/entities/viewer/api/viewer.server'
import { seoulToday } from '@/shared/lib/dates'

function cleanName(value: unknown) {
  const name = String(value ?? '')
    .trim()
    .slice(0, 40)
  if (!name) throw new Error('이름을 입력해 주세요.')
  return name
}

export const createTemplate = createServerFn({ method: 'POST' })
  .validator((input: { name: string; from: 'latest' | 'basic'; doc?: unknown }) => ({
    name: cleanName(input.name),
    from: input.from === 'basic' ? ('basic' as const) : ('latest' as const),
    doc: input.doc === undefined ? undefined : docSchema.parse(input.doc),
  }))
  .handler(async ({ data: { name, from, doc: given } }) => {
    const { supabase, viewer } = await requireUnreleasedEditor()
    const latest = !given && from === 'latest' ? await getLatestDraft(supabase) : null
    const doc = given ?? latest?.doc ?? templateDoc(seoulToday())
    const { data, error } = await supabase
      .from('bulletin_templates')
      .insert({ name, doc, updated_by: viewer.userId })
      .select('id')
      .single()
    if (error) throw new Error('템플릿을 만들지 못했어요.')
    return { id: data.id as string }
  })

export const saveTemplate = createServerFn({ method: 'POST' })
  .validator((input: { id: string; doc: unknown }) => ({ id: String(input.id), doc: docSchema.parse(input.doc) }))
  .handler(async ({ data: { id, doc } }) => {
    const { supabase, viewer } = await requireUnreleasedEditor()
    const { error } = await supabase
      .from('bulletin_templates')
      .update({ doc, updated_at: new Date().toISOString(), updated_by: viewer.userId })
      .eq('id', id)
    if (error) throw new Error('템플릿을 저장하지 못했어요.')
  })

export const renameTemplate = createServerFn({ method: 'POST' })
  .validator((input: { id: string; name: string }) => ({ id: String(input.id), name: cleanName(input.name) }))
  .handler(async ({ data: { id, name } }) => {
    const { supabase } = await requireUnreleasedEditor()
    const { error } = await supabase.from('bulletin_templates').update({ name }).eq('id', id)
    if (error) throw new Error('이름을 바꾸지 못했어요.')
  })

export const deleteTemplate = createServerFn({ method: 'POST' })
  .validator((id: string) => String(id))
  .handler(async ({ data: id }) => {
    const { supabase } = await requireUnreleasedEditor()
    const { error } = await supabase.from('bulletin_templates').delete().eq('id', id)
    if (error) throw new Error('템플릿을 지우지 못했어요.')
  })

export const loadTemplateDoc = createServerFn()
  .validator((id: string) => String(id))
  .handler(async ({ data: id }) => {
    const { supabase } = await requireUnreleasedEditor()
    const template = await getTemplate(supabase, id)
    if (!template) throw new Error('템플릿을 찾지 못했어요.')
    return template.doc
  })
