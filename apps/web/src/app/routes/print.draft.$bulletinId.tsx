import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getDraft } from '@/entities/bulletin/api/queries'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { PrintPages } from '@/widgets/bulletin-sheet'

const UUID = /^[0-9a-f-]{36}$/

const loadDraft = createServerFn()
  .validator((id: string) => String(id))
  .handler(async ({ data: id }) => {
    const { supabase } = await guardPage(`/print/draft/${id}`, 'unreleased')
    const draft = await getDraft(supabase, id)
    return draft?.doc ?? null
  })

export const Route = createFileRoute('/print/draft/$bulletinId')({
  loader: async ({ params }) => {
    if (!UUID.test(params.bulletinId)) throw notFound()
    const doc = await loadDraft({ data: params.bulletinId })
    if (!doc) throw notFound()
    return doc
  },
  component: PrintDraft,
})

function PrintDraft() {
  return <PrintPages doc={Route.useLoaderData()} autoPrint />
}
