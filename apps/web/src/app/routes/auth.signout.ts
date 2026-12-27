import { createFileRoute } from '@tanstack/react-router'

import { redirectResponse } from '@/shared/lib/redirect-response'
import { createClient } from '@durein/platform/supabase/server'

export const Route = createFileRoute('/auth/signout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        await createClient().auth.signOut()
        return redirectResponse(new URL('/', request.url), 303)
      },
    },
  },
})
