import type { BulletinDoc } from '@/entities/bulletin/model/types'
import { createClient } from '@durein/platform/supabase/client'

import { SaveConflict } from '../model/use-autosave'

export function draftSaver(bulletinId: string, initialRevision: number) {
  let revision = initialRevision
  return async function save(doc: BulletinDoc) {
    const { data, error } = await createClient().rpc('save_bulletin_draft', {
      p_bulletin_id: bulletinId,
      p_doc: doc,
      p_base_revision: revision,
    })
    if (error) throw error.code === '40001' ? new SaveConflict() : new Error(error.message)
    revision = data as number
  }
}
