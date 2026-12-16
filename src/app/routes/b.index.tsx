import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getLatestPublished } from '@/entities/bulletin/api/queries'
import { createPublicClient } from '@/shared/lib/supabase/server'

const latestDate = createServerFn().handler(async () => {
  const latest = await getLatestPublished(createPublicClient())
  return latest?.date ?? null
})

export const Route = createFileRoute('/b/')({
  loader: async () => {
    const date = await latestDate()
    if (!date) throw redirect({ to: '/bulletins' })
    throw redirect({ to: '/bulletins/$date', params: { date } })
  },
})
