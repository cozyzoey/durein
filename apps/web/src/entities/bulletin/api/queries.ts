import type { SupabaseClient } from '@supabase/supabase-js'

import { parseDoc } from '../model/doc'
import type { Bulletin, BulletinDraft, BulletinTemplate, BulletinVersion } from '../model/types'

const BULLETIN_COLUMNS = 'id, date, issue, status, current_version_id, created_at, updated_at'

export async function listBulletins(supabase: SupabaseClient, limit = 60) {
  const { data, error } = await supabase
    .from('bulletins')
    .select(BULLETIN_COLUMNS)
    .order('date', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as Bulletin[]
}

export async function getBulletinByDate(supabase: SupabaseClient, date: string) {
  const { data, error } = await supabase.from('bulletins').select(BULLETIN_COLUMNS).eq('date', date).maybeSingle()
  if (error) throw error
  return data as Bulletin | null
}

export async function getLatestPublished(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('bulletins')
    .select(BULLETIN_COLUMNS)
    .eq('status', 'published')
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data as Bulletin | null
}

function toVersion(row: Record<string, unknown>): BulletinVersion {
  return { ...(row as unknown as BulletinVersion), doc: parseDoc(row.doc) }
}

export async function getVersion(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.from('bulletin_versions').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? toVersion(data) : null
}

export async function getVersionByNo(supabase: SupabaseClient, bulletinId: string, versionNo: number) {
  const { data, error } = await supabase
    .from('bulletin_versions')
    .select('*')
    .eq('bulletin_id', bulletinId)
    .eq('version_no', versionNo)
    .maybeSingle()
  if (error) throw error
  return data ? toVersion(data) : null
}

export async function listVersions(supabase: SupabaseClient, bulletinId: string) {
  const { data, error } = await supabase
    .from('bulletin_versions')
    .select('id, bulletin_id, version_no, pdf_path, published_at, published_by_name')
    .eq('bulletin_id', bulletinId)
    .order('version_no', { ascending: false })
  if (error) throw error
  return (data ?? []) as Omit<BulletinVersion, 'doc'>[]
}

export async function getDraft(supabase: SupabaseClient, bulletinId: string) {
  const { data, error } = await supabase
    .from('bulletin_drafts')
    .select('bulletin_id, doc, revision, updated_at')
    .eq('bulletin_id', bulletinId)
    .maybeSingle()
  if (error) throw error
  return data ? ({ ...data, doc: parseDoc(data.doc) } as BulletinDraft) : null
}

export function pdfPublicUrl(supabase: SupabaseClient, path: string | null) {
  if (!path) return null
  return supabase.storage.from('bulletin-pdfs').getPublicUrl(path).data.publicUrl
}

export async function listTemplates(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('bulletin_templates')
    .select('id, name, updated_at')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Omit<BulletinTemplate, 'doc'>[]
}

export async function getTemplate(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase
    .from('bulletin_templates')
    .select('id, name, doc, updated_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? ({ ...data, doc: parseDoc(data.doc) } as BulletinTemplate) : null
}

export async function getLatestDraft(supabase: SupabaseClient, beforeDate?: string) {
  let query = supabase.from('bulletins').select('id').order('date', { ascending: false }).limit(1)
  if (beforeDate) query = query.lt('date', beforeDate)
  const { data, error } = await query.maybeSingle()
  if (error) throw error
  return data ? getDraft(supabase, data.id) : null
}
