import { notFound, redirect } from 'next/navigation'

import { getDraft } from '@/entities/bulletin/api/queries'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { createClient } from '@/shared/lib/supabase/server'

import { PrintPages } from '../../print-pages'

export default async function PrintDraft({ params }: PageProps<'/print/draft/[bulletinId]'>) {
  const { bulletinId } = await params
  const viewer = await getViewer()
  if (!viewer.isEditor) redirect('/login')
  if (!/^[0-9a-f-]{36}$/.test(bulletinId)) notFound()
  const draft = await getDraft(await createClient(), bulletinId)
  if (!draft) notFound()
  return <PrintPages doc={draft.doc} autoPrint />
}
