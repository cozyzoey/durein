import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/roster/')({
  beforeLoad: () => {
    throw redirect({ to: '/roster/$board', params: { board: 'serving' } })
  },
})
