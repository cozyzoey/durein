import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getVersion } from '@/entities/bulletin/api/queries'
import { PUBLIC_CACHE } from '@/shared/config/cache'
import { createPublicClient } from '@/shared/lib/supabase/server'
import { PrintPages } from '@/widgets/bulletin-sheet'

const UUID = /^[0-9a-f-]{36}$/

const loadVersion = createServerFn()
  .validator((id: string) => String(id))
  .handler(async ({ data: id }) => {
    const version = await getVersion(createPublicClient(), id)
    return version?.doc ?? null
  })

export const Route = createFileRoute('/print/$versionId')({
  loader: async ({ params }) => {
    if (!UUID.test(params.versionId)) throw notFound()
    const doc = await loadVersion({ data: params.versionId })
    if (!doc) throw notFound()
    return doc
  },
  headers: () => ({ 'Cache-Control': PUBLIC_CACHE }),
  component: PrintVersion,
})

function PrintVersion() {
  return <PrintPages doc={Route.useLoaderData()} />
}
