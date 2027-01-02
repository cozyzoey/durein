import { useRouter } from '@tanstack/react-router'
import { startTransition, useEffect, useRef, useState } from 'react'

import { currentTap, dismissNotice, notify } from '@durein/platform/notify'

const DOUBLE_TAP_MS = 500

export type SaveState = { cell: string; step: 'saving' | 'saved' | 'failed' | 'unsure'; savedAt?: string }

export type SaveResult = { ok: boolean; message: string; savedAt?: string; undoData?: string }

export type Change = {
  key: string
  cell: string
  save: (undoing?: SaveResult) => Promise<SaveResult>
  done: string
  unsure: string
  undo?: Change
  voids?: string | string[]
  tap?: boolean
}

export type SaveChange = (change: Change) => Promise<boolean>

export function useRowSaves({
  afterSave,
  latestNoticeOnly = false,
}: { afterSave?: (id: string) => Promise<unknown>; latestNoticeOnly?: boolean } = {}) {
  const router = useRouter()
  const [saves, setSaves] = useState<Record<string, SaveState>>({})
  const [tapsLocked, setTapsLocked] = useState(false)
  const queue = useRef(new Map<string, Promise<boolean>>())
  const undoNotices = useRef(new Map<string, string | number>())
  const lastNotice = useRef<string | number>(undefined)
  const lockTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(lockTimer.current), [])

  function lockTaps() {
    clearTimeout(lockTimer.current)
    setTapsLocked(true)
    lockTimer.current = setTimeout(() => setTapsLocked(false), DOUBLE_TAP_MS)
  }

  function closeUndo(noticeKey: string) {
    const notice = undoNotices.current.get(noticeKey)
    if (notice !== undefined) void dismissNotice(notice)
    undoNotices.current.delete(noticeKey)
  }

  async function apply(id: string, change: Change, startedBy: ReturnType<typeof currentTap>) {
    const { cell, undo } = change
    const mark = (step: SaveState['step'], savedAt?: string) =>
      setSaves((all) => ({ ...all, [id]: { cell, step, savedAt } }))
    const noticeKey = `${id}:${change.key}`
    closeUndo(noticeKey)
    mark('saving')
    try {
      const result = await change.save()
      const { ok, message } = result
      if (ok) for (const key of [change.voids ?? []].flat()) closeUndo(`${id}:${key}`)
      await router.invalidate({ sync: true })
      await afterSave?.(id)
      if (change.tap) lockTaps()
      startTransition(() => mark(ok ? 'saved' : message === change.unsure ? 'unsure' : 'failed', result.savedAt))
      if (latestNoticeOnly && lastNotice.current !== undefined) void dismissNotice(lastNotice.current)
      const notice = await notify(
        ok ? 'success' : 'error',
        ok ? change.done : message,
        ok && undo
          ? {
              label: '되돌리기',
              onClick: () => void save(id, { ...undo, save: () => undo.save(result) }),
              keepFocus: true,
              startedBy,
            }
          : undefined,
      )
      lastNotice.current = notice
      if (ok && undo) undoNotices.current.set(noticeKey, notice)
      return ok
    } catch {
      mark('unsure')
      void notify('error', change.unsure)
      return false
    }
  }

  function save(id: string, change: Change) {
    if (change.tap) lockTaps()
    const startedBy = currentTap()
    const before = queue.current.get(id)
    const run = before ? before.then(() => apply(id, change, startedBy)) : apply(id, change, startedBy)
    queue.current.set(id, run)
    void run.then(() => {
      if (queue.current.get(id) === run) queue.current.delete(id)
    })
    return run
  }

  return { saves, save, tapsLocked }
}
