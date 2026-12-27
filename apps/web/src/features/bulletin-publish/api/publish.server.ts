import '@tanstack/react-start/server-only'

import { getRequestUrl } from '@tanstack/react-start/server'

import { getVersion } from '@/entities/bulletin/api/queries'
import type { ServerSupabase } from '@durein/platform/supabase/server'

import { renderPdf } from './render-pdf'

function siteOrigin() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '')
  return getRequestUrl({ xForwardedHost: true, xForwardedProto: true }).origin
}

export async function attachPdf(supabase: ServerSupabase, versionId: string) {
  const version = await getVersion(supabase, versionId)
  if (!version) throw new Error('발행본을 찾지 못했어요.')
  const { data: bulletin } = await supabase.from('bulletins').select('date').eq('id', version.bulletin_id).single()
  const pdf = await renderPdf(`${siteOrigin()}/print/${versionId}`)
  const path = `${bulletin?.date ?? 'unknown'}/v${version.version_no}-${versionId.slice(0, 8)}.pdf`
  const { error: uploadError } = await supabase.storage
    .from('bulletin-pdfs')
    .upload(path, pdf, { contentType: 'application/pdf', upsert: true })
  if (uploadError) throw uploadError
  const { error } = await supabase.from('bulletin_versions').update({ pdf_path: path }).eq('id', versionId)
  if (error) throw error
  return path
}
