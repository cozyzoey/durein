import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { canEdit } from '@durein/platform/viewer'
import { guardPage } from '@durein/platform/viewer.server'

const settingsHome = createServerFn().handler(async () => {
  const { viewer } = await guardPage('/settings', 'member')
  if (viewer.isAdmin) return '/settings/members'
  return canEdit(viewer, 'people') ? '/people' : '/me'
})

export const Route = createFileRoute('/_app/settings/')({
  loader: async () => {
    throw redirect({ href: await settingsHome() })
  },
})
