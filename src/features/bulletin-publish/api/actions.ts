import { createServerFn } from '@tanstack/react-start'

import { getDraft, getLatestDraft, getTemplate, getVersion } from '@/entities/bulletin/api/queries'
import { parseDoc, retargetDoc } from '@/entities/bulletin/model/doc'
import { issueFor } from '@/entities/bulletin/model/issue'
import { applyTemplate, templateDoc } from '@/entities/bulletin/model/template'
import { requireUnreleasedEditor } from '@/entities/viewer/api/viewer.server'
import { isIsoDate } from '@/shared/lib/dates'

import { attachPdf } from './publish.server'

const id = (value: string) => String(value)

export const createBulletin = createServerFn({ method: 'POST' })
  .validator((input: { date: string; source: string }) => ({ date: String(input.date), source: String(input.source) }))
  .handler(async ({ data: { date, source } }) => {
    const { supabase, viewer } = await requireUnreleasedEditor()
    if (!isIsoDate(date)) throw new Error('날짜를 확인해 주세요.')
    const editHref = `/bulletins/${date}/edit`
    const { data: existing } = await supabase.from('bulletins').select('id').eq('date', date).maybeSingle()
    if (existing) return { href: editHref }

    const previous = await getLatestDraft(supabase, date)
    let doc = previous ? retargetDoc(previous.doc, date) : templateDoc(date)
    if (source === 'basic') doc = templateDoc(date)
    if (source.startsWith('saved:')) {
      const template = await getTemplate(supabase, source.slice(6))
      if (!template) throw new Error('템플릿을 찾지 못했어요.')
      doc = applyTemplate(template.doc, previous?.doc ?? null, date)
    }

    const { data: bulletin, error } = await supabase
      .from('bulletins')
      .insert({ date, issue: issueFor(date), created_by: viewer.userId })
      .select('id')
      .single()
    if (error) throw new Error('주보를 만들지 못했어요.')
    const { error: draftError } = await supabase.from('bulletin_drafts').insert({ bulletin_id: bulletin.id, doc })
    if (draftError) throw new Error('초안을 만들지 못했어요.')
    return { href: editHref }
  })

export const publishBulletin = createServerFn({ method: 'POST' })
  .validator(id)
  .handler(async ({ data: bulletinId }) => {
    const { supabase } = await requireUnreleasedEditor()
    const { data: versionId, error } = await supabase.rpc('publish_bulletin', { p_bulletin_id: bulletinId })
    if (error) return { ok: false as const, message: '발행하지 못했어요.' }
    const version = await getVersion(supabase, versionId as string)
    let pdfError: string | null = null
    try {
      await attachPdf(supabase, versionId as string)
    } catch (e) {
      pdfError = e instanceof Error ? e.message : 'PDF 오류'
    }
    return { ok: true as const, versionId: versionId as string, versionNo: version?.version_no ?? null, pdfError }
  })

export const regeneratePdf = createServerFn({ method: 'POST' })
  .validator(id)
  .handler(async ({ data: versionId }) => {
    const { supabase } = await requireUnreleasedEditor()
    try {
      await attachPdf(supabase, versionId)
      return { ok: true as const }
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : 'PDF를 만들지 못했어요.' }
    }
  })

export const restoreVersion = createServerFn({ method: 'POST' })
  .validator(id)
  .handler(async ({ data: versionId }) => {
    const { supabase } = await requireUnreleasedEditor()
    const version = await getVersion(supabase, versionId)
    if (!version) return { ok: false as const, message: '발행본을 찾지 못했어요.' }
    const draft = await getDraft(supabase, version.bulletin_id)
    if (!draft) return { ok: false as const, message: '초안을 찾지 못했어요.' }
    const { error } = await supabase.rpc('save_bulletin_draft', {
      p_bulletin_id: version.bulletin_id,
      p_doc: parseDoc(version.doc),
      p_base_revision: draft.revision,
    })
    if (error) return { ok: false as const, message: '되돌리지 못했어요.' }
    return { ok: true as const }
  })
