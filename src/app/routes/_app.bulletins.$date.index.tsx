import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import {
  getBulletinByDate,
  getVersion,
  getVersionByNo,
  listBulletins,
  pdfPublicUrl,
} from '@/entities/bulletin/api/queries'
import { listAssignments, listRoles } from '@/entities/duty/api/queries'
import { BOARD_IDS } from '@/entities/duty/model/types'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { guardUnreleased } from '@/entities/viewer/api/viewer.server'
import { useViewer } from '@/entities/viewer/model/use-viewer'
import { PRIVATE_CACHE } from '@/shared/config/cache'
import { isIsoDate, seoulToday, sundayOnOrAfter } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import type { ServerSupabase } from '@/shared/lib/supabase/server'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { ModeToggle } from '@/shared/ui/mode-toggle'
import { BulletinDatePicker } from '@/widgets/bulletin-reader/ui/date-picker'
import { BulletinReader, type ReaderDuty } from '@/widgets/bulletin-reader/ui/bulletin-reader'

const loadBulletin = createServerFn()
  .validator((input: { date: string; v?: number }) => ({
    date: String(input.date),
    v: Number.isInteger(input.v) ? Number(input.v) : undefined,
  }))
  .handler(async ({ data: { date, v } }) => {
    const supabase = await guardUnreleased()
    const bulletin = await getBulletinByDate(supabase, date)
    if (!bulletin) return null
    const version =
      v !== undefined
        ? await getVersionByNo(supabase, bulletin.id, v)
        : bulletin.current_version_id
          ? await getVersion(supabase, bulletin.current_version_id)
          : null
    const today = seoulToday()
    const list = await listBulletins(supabase)
    const dates = list.filter((b) => b.status === 'published').map((b) => b.date)
    const dutyFrom = dates[0] === date ? today : date
    const dutySunday = dates[0] === date ? sundayOnOrAfter(today) : date
    return {
      bulletin,
      version,
      pdf: pdfPublicUrl(supabase, version?.pdf_path ?? null),
      dates,
      today,
      dutySunday,
      duties: await dutiesBetween(supabase, dutyFrom, dutySunday),
    }
  })

async function dutiesBetween(supabase: ServerSupabase, from: string, to: string): Promise<ReaderDuty[]> {
  const roles = (await Promise.all(BOARD_IDS.map((board) => listRoles(supabase, board)))).flat()
  const byId = new Map(roles.map((r) => [r.id, r]))
  const assignments = await listAssignments(
    supabase,
    roles.map((r) => r.id),
    from,
    to,
  )
  return assignments.flatMap((a) => {
    const role = byId.get(a.role_id)
    return role && a.value
      ? [{ board: role.board_id, date: a.date, group: role.group_name, role: role.name, value: a.value }]
      : []
  })
}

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
  headers: () => ({ 'Cache-Control': PRIVATE_CACHE }),
  head: ({ params }) => pageHead(isIsoDate(params.date) ? `${longKoreanDate(params.date)} 주보` : '주보'),
  component: BulletinPage,
})

function BulletinPage() {
  const { date } = Route.useParams()
  const { bulletin, version, pdf, dates, today, dutySunday, duties } = Route.useLoaderData()
  const { viewer } = useViewer()

  return (
    <main className="w-full pb-6">
      <BulletinDatePicker
        date={date}
        dates={dates.includes(date) ? dates : [date, ...dates].sort().reverse()}
        actions={
          viewer.isEditor && (
            <>
              <Button
                asChild
                variant="ghost"
                className="press text-muted-foreground h-12 rounded-xl px-4 text-[17px] font-semibold"
              >
                <AppLink href="/bulletins">주보 관리</AppLink>
              </Button>
              <ModeToggle editing={false} href={`/bulletins/${date}/edit`} />
            </>
          )
        }
      />
      {version ? (
        <BulletinReader
          key={version.id}
          doc={version.doc}
          issueLabel={bulletin.issue}
          latest={dates[0] === date}
          duties={duties}
          dutySunday={dutySunday}
          today={today}
        />
      ) : (
        <p className="text-muted-foreground px-4 py-10 text-center text-base">아직 발행하지 않은 주보예요.</p>
      )}
      {viewer.isEditor && (
        <div className="mx-auto mt-6 flex max-w-xl flex-wrap gap-2 px-4 md:max-w-320 md:px-8 lg:px-12">
          <Button asChild variant="secondary" className="press h-11 rounded-xl text-base">
            <AppLink href={`/bulletins/${date}/history`}>발행 이력</AppLink>
          </Button>
          {pdf && (
            <Button asChild variant="secondary" className="press h-11 rounded-xl text-base">
              <a href={pdf} target="_blank" rel="noreferrer">
                인쇄용 PDF
              </a>
            </Button>
          )}
        </div>
      )}
    </main>
  )
}
