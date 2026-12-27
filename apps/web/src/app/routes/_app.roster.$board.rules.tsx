import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/roster/$board/rules')({
  beforeLoad: ({ params, search }) => {
    const redo = (search as Record<string, unknown>).redo ? true : undefined
    throw redirect({ to: '/roster/$board/edit', params, search: { panel: 'rules', redo } })
  },
})
