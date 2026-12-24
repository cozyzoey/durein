import { createFileRoute } from '@tanstack/react-router'

import { handleStyleAssist } from '@/features/bulletin-style/api/style-assist.server'

export const Route = createFileRoute('/api/bulletin-style')({
  server: {
    handlers: {
      POST: ({ request }) => handleStyleAssist(request),
    },
  },
})
