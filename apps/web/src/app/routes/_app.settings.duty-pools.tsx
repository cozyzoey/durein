import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/settings/duty-pools')({
  beforeLoad: () => {
    throw redirect({ to: '/roster/$board/edit', params: { board: 'serving' }, search: { panel: 'pools' } })
  },
})
