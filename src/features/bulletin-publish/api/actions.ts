'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { getDraft, getVersion } from '@/entities/bulletin/api/queries'
import { issueFor } from '@/entities/bulletin/model/issue'
import { parseDoc, retargetDoc } from '@/entities/bulletin/model/doc'
import { templateDoc } from '@/entities/bulletin/model/template'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { isIsoDate } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'

import { renderPdf } from './render-pdf'

async function requireEditor() {
  const viewer = await getViewer()
  if (!viewer.isEditor) throw new Error('편집 권한이 없어요.')
  return viewer
}

async function siteOrigin() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') || host?.startsWith('127.') ? 'http' : 'https')
  return `${proto}://${host}`
}

export async function createBulletin(formData: FormData) {
  await requireEditor()
  const date = String(formData.get('date') ?? '')
  const source = String(formData.get('source') ?? 'previous')
  if (!isIsoDate(date)) throw new Error('날짜를 확인해 주세요.')
  const supabase = await createClient()
  const { data: existing } = await supabase.from('bulletins').select('id').eq('date', date).maybeSingle()
  if (existing) redirect(`/bulletins/${date}/edit`)

  let doc = templateDoc(date)
  if (source === 'previous') {
    const { data: prev } = await supabase
      .from('bulletins')
      .select('id')
      .lt('date', date)
      .order('date', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (prev) {
      const draft = await getDraft(supabase, prev.id)
      if (draft) doc = retargetDoc(draft.doc, date)
    }
  }

  const { data: user } = await supabase.auth.getClaims()
  const { data: bulletin, error } = await supabase
    .from('bulletins')
    .insert({ date, issue: issueFor(date), created_by: user?.claims?.sub })
    .select('id')
    .single()
  if (error) throw error
  const { error: draftError } = await supabase.from('bulletin_drafts').insert({ bulletin_id: bulletin.id, doc })
  if (draftError) throw draftError
  revalidatePath('/bulletins')
  redirect(`/bulletins/${date}/edit`)
}

async function attachPdf(versionId: string) {
  const supabase = await createClient()
  const version = await getVersion(supabase, versionId)
  if (!version) throw new Error('발행본을 찾지 못했어요.')
  const { data: bulletin } = await supabase.from('bulletins').select('date').eq('id', version.bulletin_id).single()
  const pdf = await renderPdf(`${await siteOrigin()}/print/${versionId}`)
  const path = `${bulletin?.date ?? 'unknown'}/v${version.version_no}-${versionId.slice(0, 8)}.pdf`
  const { error: uploadError } = await supabase.storage
    .from('bulletin-pdfs')
    .upload(path, pdf, { contentType: 'application/pdf', upsert: true })
  if (uploadError) throw uploadError
  const { error } = await supabase.from('bulletin_versions').update({ pdf_path: path }).eq('id', versionId)
  if (error) throw error
  return path
}

export async function publishBulletin(bulletinId: string) {
  await requireEditor()
  const supabase = await createClient()
  const { data: versionId, error } = await supabase.rpc('publish_bulletin', { p_bulletin_id: bulletinId })
  if (error) return { ok: false as const, message: '발행하지 못했어요.' }
  let pdfError: string | null = null
  try {
    await attachPdf(versionId as string)
  } catch (e) {
    pdfError = e instanceof Error ? e.message : 'PDF 오류'
  }
  revalidatePath('/bulletins', 'layout')
  return { ok: true as const, versionId: versionId as string, pdfError }
}

export async function regeneratePdf(versionId: string) {
  await requireEditor()
  try {
    await attachPdf(versionId)
    revalidatePath('/bulletins', 'layout')
    return { ok: true as const }
  } catch (e) {
    return { ok: false as const, message: e instanceof Error ? e.message : 'PDF를 만들지 못했어요.' }
  }
}

export async function restoreVersion(versionId: string) {
  await requireEditor()
  const supabase = await createClient()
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
  revalidatePath('/bulletins', 'layout')
  return { ok: true as const }
}
