import { createServerFn } from '@tanstack/react-start'

import type { UnitMembership } from '@/entities/duty/model/grid'
import { createPublicClient } from '@durein/platform/supabase/server'

export const loadMyUnits = createServerFn({ method: 'GET' })
  .validator((input: { name: string }) => ({ name: input.name.trim().slice(0, 40) }))
  .handler(async ({ data }) => {
    const { data: rows, error } = await createPublicClient().rpc('unit_memberships_for_name', { p_name: data.name })
    if (error) throw error
    return (rows ?? []) as UnitMembership[]
  })
