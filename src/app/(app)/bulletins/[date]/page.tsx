import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getBulletinByDate, getVersion, getVersionByNo, pdfPublicUrl } from '@/entities/bulletin/api/queries'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { isIsoDate } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { BulletinReader } from '@/widgets/bulletin-reader/ui/bulletin-reader'

export async function generateMetadata({ params }: PageProps<'/bulletins/[date]'>): Promise<Metadata> {
  const { date } = await params
  return { title: isIsoDate(date) ? `${longKoreanDate(date)} 주보` : '주보' }
}

export default async function BulletinPage({ params, searchParams }: PageProps<'/bulletins/[date]'>) {
  const { date } = await params
  const { v } = await searchParams
  if (!isIsoDate(date)) notFound()
  const viewer = await getViewer()
  const supabase = await createClient()
  const bulletin = await getBulletinByDate(supabase, date)
  if (!bulletin) notFound()
  const versionNo = typeof v === 'string' ? Number(v) : NaN
  const version = Number.isInteger(versionNo)
    ? await getVersionByNo(supabase, bulletin.id, versionNo)
    : bulletin.current_version_id
      ? await getVersion(supabase, bulletin.current_version_id)
      : null
  const pdf = pdfPublicUrl(supabase, version?.pdf_path ?? null)

  return (
    <main className="w-full">
      <PageHeader
        title={`${longKoreanDate(date)} 주보`}
        description={`${bulletin.issue}호${version && Number.isInteger(versionNo) ? ` · ${version.version_no}판` : ''}`}
        actions={
          <>
            {pdf && (
              <Button asChild variant="outline" className="h-11 text-base">
                <a href={pdf} target="_blank" rel="noreferrer">
                  인쇄본 PDF
                </a>
              </Button>
            )}
            {viewer.isEditor && (
              <>
                <Button asChild variant="outline" className="h-11 text-base">
                  <Link href={`/bulletins/${date}/history`}>발행 이력</Link>
                </Button>
                <Button asChild className="h-11 text-base">
                  <Link href={`/bulletins/${date}/edit`}>수정</Link>
                </Button>
              </>
            )}
            {!viewer.userId && (
              <Button asChild variant="ghost" className="h-11 text-base">
                <Link href={`/login?next=/bulletins/${date}/edit`}>수정</Link>
              </Button>
            )}
          </>
        }
      />
      {version ? (
        <BulletinReader doc={version.doc} />
      ) : (
        <p className="px-4 py-10 text-center text-base text-muted-foreground lg:px-8">아직 발행하지 않은 주보예요.</p>
      )}
    </main>
  )
}
