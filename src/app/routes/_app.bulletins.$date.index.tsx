import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getBulletinByDate, getVersion, getVersionByNo, pdfPublicUrl } from '@/entities/bulletin/api/queries'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { isIsoDate } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { createPublicClient } from '@/shared/lib/supabase/server'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { BulletinReader } from '@/widgets/bulletin-reader/ui/bulletin-reader'

const loadBulletin = createServerFn()
  .validator((input: { date: string; v?: number }) => ({
    date: String(input.date),
    v: Number.isInteger(input.v) ? Number(input.v) : undefined,
  }))
  .handler(async ({ data: { date, v } }) => {
    const supabase = createPublicClient()
    const bulletin = await getBulletinByDate(supabase, date)
    if (!bulletin) return null
    const version =
      v !== undefined
        ? await getVersionByNo(supabase, bulletin.id, v)
        : bulletin.current_version_id
          ? await getVersion(supabase, bulletin.current_version_id)
          : null
    return { bulletin, version, pdf: pdfPublicUrl(supabase, version?.pdf_path ?? null) }
  })

export const Route = createFileRoute('/_app/bulletins/$date/')({
  validateSearch: (search: Record<string, unknown>): { v?: number } => {
    const v = Number(search.v)
    return Number.isInteger(v) && v > 0 ? { v } : {}
  },
  loaderDeps: ({ search }) => ({ v: search.v }),
  loader: async ({ params, deps }) => {
    if (!isIsoDate(params.date)) throw notFound()
    const result = await loadBulletin({ data: { date: params.date, v: deps.v } })
    if (!result) throw notFound()
    return result
  },
  headers: () => ({ 'Cache-Control': PUBLIC_CACHE }),
  head: ({ params }) => pageHead(isIsoDate(params.date) ? `${longKoreanDate(params.date)} 주보` : '주보'),
  component: BulletinPage,
})

function BulletinPage() {
  const { date } = Route.useParams()
  const { v } = Route.useSearch()
  const { bulletin, version, pdf } = Route.useLoaderData()
  const { viewer, ready } = useViewer()

  return (
    <main className="w-full">
      <PageHeader
        title={`${longKoreanDate(date)} 주보`}
        description={`${bulletin.issue}호${version && v !== undefined ? ` · ${version.version_no}판` : ''}`}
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
                  <AppLink href={`/bulletins/${date}/history`}>발행 이력</AppLink>
                </Button>
                <Button asChild className="h-11 text-base">
                  <AppLink href={`/bulletins/${date}/edit`}>수정</AppLink>
                </Button>
              </>
            )}
            {ready && !viewer.userId && (
              <Button asChild variant="ghost" className="h-11 text-base">
                <AppLink href={`/login?next=/bulletins/${date}/edit`}>수정</AppLink>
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
