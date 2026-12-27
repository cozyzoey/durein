import { createFileRoute } from '@tanstack/react-router'

import { safeNext } from '@/shared/lib/safe-next'
import { redirectResponse } from '@/shared/lib/redirect-response'
import { createClient } from '@durein/platform/supabase/server'

export const Route = createFileRoute('/auth/callback')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const code = url.searchParams.get('code')
        const next = safeNext(url.searchParams.get('next'))
        if (code) {
          const { error } = await createClient().auth.exchangeCodeForSession(code)
          if (!error) return redirectResponse(new URL(next, url.origin))
        }
        return redirectResponse(new URL('/login?error=1', url.origin))
      },
    },
  },
})
