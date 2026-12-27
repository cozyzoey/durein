import { useEffect, useRef, useState } from 'react'

import type { BulletinDoc } from '@/entities/bulletin/model/types'

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict'

export type SaveDoc = (doc: BulletinDoc) => Promise<void>

export class SaveConflict extends Error {}

export function useAutosave(doc: BulletinDoc, save: SaveDoc) {
  const [state, setState] = useState<SaveState>('saved')
  const saved = useRef(doc)
  const inflight = useRef(false)
  const blocked = useRef(false)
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
    if (inflight.current || blocked.current) return
    const snapshot = latest.current
    if (snapshot === saved.current) return
    inflight.current = true
    setState('saving')
    try {
      await save(snapshot)
    } catch (error) {
      inflight.current = false
      blocked.current = error instanceof SaveConflict
      setState(blocked.current ? 'conflict' : 'error')
      return
    }
    inflight.current = false
    saved.current = snapshot
    setState(latest.current === snapshot ? 'saved' : 'dirty')
    if (latest.current !== snapshot) window.setTimeout(flush, 300)
  }

  return { state, flush }
}
