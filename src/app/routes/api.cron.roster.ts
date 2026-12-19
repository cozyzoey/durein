import { createFileRoute } from '@tanstack/react-router'

import { handleWeeklyRoster } from '@/features/rule-run/api/weekly.server'

export const Route = createFileRoute('/api/cron/roster')({
  server: {
    handlers: {
      GET: ({ request }) => handleWeeklyRoster(request),
    },
  },
})
