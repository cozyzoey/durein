import { notFound } from 'next/navigation'

import { getVersion } from '@/entities/bulletin/api/queries'
import { createAnonClient } from '@/shared/lib/supabase/server'

import { PrintPages } from '../print-pages'

export default async function PrintVersion({ params }: PageProps<'/print/[versionId]'>) {
  const { versionId } = await params
  if (!/^[0-9a-f-]{36}$/.test(versionId)) notFound()
  const version = await getVersion(createAnonClient(), versionId)
  if (!version) notFound()
  return <PrintPages doc={version.doc} />
}
