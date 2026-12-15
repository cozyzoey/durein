import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { getBulletinByDate, listVersions, pdfPublicUrl } from '@/entities/bulletin/api/queries'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { VersionActions } from '@/features/bulletin-publish/ui/version-actions'
import { formatDateTime, isIsoDate } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'
import { Badge } from '@/shared/ui/badge'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '발행 이력' }

export default async function HistoryPage({ params }: PageProps<'/bulletins/[date]/history'>) {
  const { date } = await params
  if (!isIsoDate(date)) notFound()
  const viewer = await getViewer()
  if (!viewer.isEditor) redirect(`/bulletins/${date}`)
  const supabase = await createClient()
  const bulletin = await getBulletinByDate(supabase, date)
  if (!bulletin) notFound()
  const versions = await listVersions(supabase, bulletin.id)
  return (
    <main className="mx-auto w-full max-w-3xl">
      <PageHeader title="발행 이력" description={`${longKoreanDate(date)} · ${bulletin.issue}호`} />
      <ol className="flex flex-col px-4 lg:px-8">
        {versions.map((version) => (
          <li key={version.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <Link href={`/bulletins/${date}?v=${version.version_no}`} className="underline-offset-4 hover:underline">
                  {version.version_no}판
                </Link>
                {version.id === bulletin.current_version_id && <Badge variant="secondary">현재</Badge>}
              </div>
              <div className="text-base text-muted-foreground">
                {formatDateTime(version.published_at)} · {version.published_by_name ?? '이름 없음'}
              </div>
            </div>
            <VersionActions versionId={version.id} pdfUrl={pdfPublicUrl(supabase, version.pdf_path)} />
          </li>
        ))}
        {versions.length === 0 && <li className="py-10 text-center text-base text-muted-foreground">아직 발행하지 않았어요.</li>}
      </ol>
    </main>
  )
}
