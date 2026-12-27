import { formData } from '@durein/platform/form-data'
import { hasModuleRole } from '@durein/platform/module'
import { guardModule, requireModule } from '@durein/platform/module.server'
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { module } from '../../module'
import { type Note, parseNote } from '../model/note'

export const listNotes = createServerFn().handler(async () => {
  const { supabase } = await guardModule(module, '/sample')
  const { data, error } = await supabase
    .from('sample_notes')
    .select('id, title, created_at')
    .order('created_at', { ascending: false })
  if (error) throw new Error('메모를 불러오지 못했어요.')
  return data as Pick<Note, 'id' | 'title' | 'created_at'>[]
})

export const getNote = createServerFn()
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase, viewer } = await guardModule(module, `/sample/${id}`)
    const { data } = await supabase.from('sample_notes').select('*').eq('id', id).maybeSingle()
    if (!data) throw notFound()
    return { note: data as Note, canDelete: hasModuleRole(module, viewer, ['manager']) }
  })

export const addNote = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireModule(module)
    const { note, error: invalid } = parseNote(data)
    if (!note) return { ok: false, message: invalid }
    const { error } = await supabase.from('sample_notes').insert(note)
    return error ? { ok: false, message: '메모를 저장하지 못했어요.' } : { ok: true, message: '메모를 저장했어요.' }
  })

export const deleteNote = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const { supabase } = await requireModule(module, ['manager'])
    const { error } = await supabase.from('sample_notes').delete().eq('id', id)
    if (error) throw new Error('메모를 지우지 못했어요.')
  })
