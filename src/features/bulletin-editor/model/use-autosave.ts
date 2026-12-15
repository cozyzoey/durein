'use client'

import { useEffect, useRef, useState } from 'react'

import type { BulletinDoc } from '@/entities/bulletin/model/types'
import { createClient } from '@/shared/lib/supabase/client'

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict'

export function useAutosave(bulletinId: string, doc: BulletinDoc, initialRevision: number) {
  const [state, setState] = useState<SaveState>('saved')
  const revision = useRef(initialRevision)
  const saved = useRef(doc)
  const inflight = useRef(false)
  const latest = useRef(doc)
  latest.current = doc

  useEffect(() => {
    if (doc === saved.current) return
    setState((s) => (s === 'conflict' ? s : 'dirty'))
    const timer = window.setTimeout(flush, 1200)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc])

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (latest.current !== saved.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  async function flush() {
    if (inflight.current || state === 'conflict') return
    const snapshot = latest.current
    if (snapshot === saved.current) return
    inflight.current = true
    setState('saving')
    const { data, error } = await createClient().rpc('save_bulletin_draft', {
      p_bulletin_id: bulletinId,
      p_doc: snapshot,
      p_base_revision: revision.current,
    })
    inflight.current = false
    if (error) {
      setState(error.code === '40001' ? 'conflict' : 'error')
      return
    }
    revision.current = data as number
    saved.current = snapshot
    setState(latest.current === snapshot ? 'saved' : 'dirty')
    if (latest.current !== snapshot) window.setTimeout(flush, 300)
  }

  return { state, flush }
}
