import { notFound, redirect } from 'next/navigation'

import { getLatestPublished } from '@/entities/bulletin/api/queries'
import { createClient } from '@/shared/lib/supabase/server'

export default async function LatestBulletin() {
  const supabase = await createClient()
  const latest = await getLatestPublished(supabase)
  if (!latest) redirect('/bulletins')
  if (!latest.date) notFound()
  redirect(`/bulletins/${latest.date}`)
}
