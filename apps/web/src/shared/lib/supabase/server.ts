import '@tanstack/react-start/server-only'

import { createServerClient } from '@supabase/ssr'
import { getCookies, setCookie, setResponseHeader } from '@tanstack/react-start/server'

import { PRIVATE_CACHE, PUBLIC_CACHE } from '@/shared/config/cache'

import { supabaseKey, supabaseUrl } from './env'

export function createClient() {
  setResponseHeader('Cache-Control', PRIVATE_CACHE)
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({ name, value }))
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) setCookie(name, value, options)
      },
    },
  })
}

export function createPublicClient(cacheControl = PUBLIC_CACHE) {
  setResponseHeader('Cache-Control', cacheControl)
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return []
      },
      setAll() {},
    },
  })
}

export type ServerSupabase = ReturnType<typeof createClient>
