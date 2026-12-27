import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'

const settingsHome = createServerFn().handler(async () => {
  const { viewer } = await guardPage('/settings', 'editor')
  return viewer.isAdmin ? '/settings/members' : '/people'
})

export const Route = createFileRoute('/_app/settings/')({
  loader: async () => {
    throw redirect({ href: await settingsHome() })
  },
})
