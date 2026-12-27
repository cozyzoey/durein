import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/b/$date')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/bulletins/$date', params })
  },
})
