import { createFileRoute } from '@tanstack/react-router'

import { toLoginMethod } from '@/shared/lib/login-method'
import { safeNext } from '@/shared/lib/safe-next'
import { redirectResponse } from '@/shared/lib/redirect-response'
import { welcomePath } from '@/shared/lib/welcome-path'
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
          if (!error)
            return redirectResponse(
              new URL(welcomePath(next, toLoginMethod(url.searchParams.get('method'))), url.origin),
            )
        }
        return redirectResponse(new URL('/login?error=1', url.origin))
      },
    },
  },
})
