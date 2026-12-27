import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getBulletinByDate, listVersions, pdfPublicUrl } from '@/entities/bulletin/api/queries'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { guardPage } from '@durein/platform/viewer.server'
import { VersionActions } from '@/features/bulletin-publish/ui/version-actions'
import { formatDateTime, isIsoDate } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { AppLink } from '@durein/ui/app-link'
import { Badge } from '@durein/ui/badge'
import { PageBody, PageHeader } from '@durein/ui/page-header'

const loadHistory = createServerFn()
  .validator((date: string) => String(date))
  .handler(async ({ data: date }) => {
    const { supabase } = await guardPage(`/bulletins/${date}/history`, 'unreleased')
    const bulletin = await getBulletinByDate(supabase, date)
    if (!bulletin) return null
    const versions = await listVersions(supabase, bulletin.id)
    return { bulletin, versions: versions.map((v) => ({ ...v, pdfUrl: pdfPublicUrl(supabase, v.pdf_path) })) }
  })

export const Route = createFileRoute('/_app/bulletins/$date/history')({
  loader: async ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound()
    const result = await loadHistory({ data: params.date })
    if (!result) throw notFound()
    return result
  },
  head: () => pageHead('발행 이력'),
  component: HistoryPage,
})

function HistoryPage() {
  const { date } = Route.useParams()
  const { bulletin, versions } = Route.useLoaderData()
  return (
    <main className="w-full pb-10">
      <PageHeader title="발행 이력" description={`${longKoreanDate(date)} · ${bulletin.issue}호`} />
      <PageBody>
        <ol className="flex max-w-3xl flex-col">
          {versions.map((version) => (
            <li key={version.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-lg font-semibold">
                  <AppLink
                    href={`/bulletins/${date}?v=${version.version_no}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {version.version_no}판
                  </AppLink>
                  {version.id === bulletin.current_version_id && <Badge variant="secondary">현재</Badge>}
                </div>
                <div className="text-muted-foreground text-base">
                  {formatDateTime(version.published_at)} · {version.published_by_name ?? '이름 없음'}
                </div>
              </div>
              <VersionActions versionId={version.id} pdfUrl={version.pdfUrl} />
            </li>
          ))}
          {versions.length === 0 && (
            <li className="text-muted-foreground py-10 text-center text-base">아직 발행하지 않았어요.</li>
          )}
        </ol>
      </PageBody>
    </main>
  )
}
