import 'server-only'

import { cache } from 'react'

import { createClient } from '@/shared/lib/supabase/server'

import { ANONYMOUS, type AppRole, type Viewer } from '../model/types'

export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return ANONYMOUS
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, role')
    .eq('id', claims.sub)
    .maybeSingle()
  const role = (profile?.role ?? 'pending') as AppRole
  return {
    userId: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    displayName: profile?.display_name ?? '',
    role,
    isEditor: role === 'editor' || role === 'admin',
    isAdmin: role === 'admin',
  }
})
