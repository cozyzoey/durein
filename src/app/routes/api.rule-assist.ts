import { createFileRoute } from '@tanstack/react-router'

import { handleAssist } from '@/features/rule-run/api/assist.server'

export const Route = createFileRoute('/api/rule-assist')({
  server: {
    handlers: {
      POST: ({ request }) => handleAssist(request),
    },
  },
})
