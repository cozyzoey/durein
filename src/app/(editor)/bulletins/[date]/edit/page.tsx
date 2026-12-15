import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { getBulletinByDate, getDraft } from '@/entities/bulletin/api/queries'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { isIsoDate } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'
import { BulletinWorkspace } from '@/widgets/bulletin-workspace/ui/bulletin-workspace'

export const metadata: Metadata = { title: '주보 편집' }

export default async function EditBulletinPage({ params }: PageProps<'/bulletins/[date]/edit'>) {
  const { date } = await params
  if (!isIsoDate(date)) notFound()
  const viewer = await getViewer()
  if (!viewer.userId) redirect(`/login?next=/bulletins/${date}/edit`)
  if (!viewer.isEditor) redirect(`/me`)
  const supabase = await createClient()
  const bulletin = await getBulletinByDate(supabase, date)
  if (!bulletin) notFound()
  const draft = await getDraft(supabase, bulletin.id)
  if (!draft) notFound()
  return (
    <BulletinWorkspace
      bulletinId={bulletin.id}
      date={bulletin.date}
      issue={bulletin.issue}
      initialDoc={draft.doc}
      initialRevision={draft.revision}
    />
  )
}
