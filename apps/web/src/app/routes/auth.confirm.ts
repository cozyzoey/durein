import type { EmailOtpType } from '@supabase/supabase-js'
import { createFileRoute } from '@tanstack/react-router'

import { safeNext } from '@/shared/lib/safe-next'
import { redirectResponse } from '@/shared/lib/redirect-response'
import { welcomePath } from '@/shared/lib/welcome-path'
import { createClient } from '@durein/platform/supabase/server'

export const Route = createFileRoute('/auth/confirm')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const tokenHash = url.searchParams.get('token_hash')
        const type = url.searchParams.get('type') as EmailOtpType | null
        const next = safeNext(url.searchParams.get('next'))
        if (tokenHash && type) {
          const { error } = await createClient().auth.verifyOtp({ type, token_hash: tokenHash })
          if (!error) return redirectResponse(new URL(welcomePath(next, 'email'), url.origin))
        }
        return redirectResponse(new URL('/login?error=1', url.origin))
      },
    },
  },
})
