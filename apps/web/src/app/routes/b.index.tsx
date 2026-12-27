import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getLatestPublished } from '@/entities/bulletin/api/queries'
import { guardUnreleased } from '@/entities/viewer/api/viewer.server'

const latestDate = createServerFn().handler(async () => {
  const latest = await getLatestPublished(await guardUnreleased())
  return latest?.date ?? null
})

export const Route = createFileRoute('/b/')({
  loader: async () => {
    const date = await latestDate()
    if (!date) throw redirect({ to: '/bulletins' })
    throw redirect({ to: '/bulletins/$date', params: { date } })
  },
})
