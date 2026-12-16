import { createFileRoute } from '@tanstack/react-router'

import { redirectResponse } from '@/shared/lib/redirect-response'
import { createClient } from '@/shared/lib/supabase/server'

export const Route = createFileRoute('/auth/signout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        await createClient().auth.signOut()
        return redirectResponse(new URL('/bulletins', request.url), 303)
      },
    },
  },
})
