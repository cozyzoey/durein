import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getBulletinByDate, getDraft, listTemplates } from '@/entities/bulletin/api/queries'
import { guardPage } from '@durein/platform/viewer.server'
import { isIsoDate } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { DesktopOnly } from '@durein/ui/desktop-only'
import { BulletinWorkspace } from '@/widgets/bulletin-workspace/ui/bulletin-workspace'

const loadDraft = createServerFn()
  .validator((date: string) => String(date))
  .handler(async ({ data: date }) => {
    const { supabase } = await guardPage(`/bulletins/${date}/edit`, 'unreleased')
    const bulletin = await getBulletinByDate(supabase, date)
    if (!bulletin) return null
    const draft = await getDraft(supabase, bulletin.id)
    if (!draft) return null
    const templates = await listTemplates(supabase)
    return { bulletin, draft, templates }
  })

export const Route = createFileRoute('/bulletins_/$date/edit')({
  loader: async ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound()
    const result = await loadDraft({ data: params.date })
    if (!result) throw notFound()
    return result
  },
  head: () => pageHead('주보 편집'),
  component: EditBulletinPage,
})

function EditBulletinPage() {
  const { bulletin, draft, templates } = Route.useLoaderData()
  return (
    <DesktopOnly backHref="/bulletins">
      <BulletinWorkspace
        key={bulletin.id}
        bulletinId={bulletin.id}
        date={bulletin.date}
        issue={bulletin.issue}
        initialDoc={draft.doc}
        initialRevision={draft.revision}
        templates={templates}
      />
    </DesktopOnly>
  )
}
