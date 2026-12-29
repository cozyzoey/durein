import { useRouter } from '@tanstack/react-router'
import { startTransition, useRef, useState } from 'react'

import { dismissNotice, notify } from '@durein/platform/notify'
import { refreshViewer } from '@durein/platform/use-viewer'

import { ROLE_UNCONFIRMED } from './member-role'

export type SaveState = { cell: '권한' | '이름' | '역할'; step: 'saving' | 'saved' | 'failed' | 'unsure' }

export type Change = {
  key: string
  cell: SaveState['cell']
  save: (undoing?: string) => Promise<{ ok: boolean; message: string; savedAt?: string }>
  done: string
  unsure: string
  undo?: Change
  voids?: string
}

export type SaveChange = (change: Change) => Promise<boolean>

export function useMemberSaves(viewerId: string | null) {
  const router = useRouter()
  const [saves, setSaves] = useState<Record<string, SaveState>>({})
  const queue = useRef(new Map<string, Promise<boolean>>())
  const undoNotices = useRef(new Map<string, string | number>())

  function closeUndo(noticeKey: string) {
    const notice = undoNotices.current.get(noticeKey)
    if (notice !== undefined) void dismissNotice(notice)
    undoNotices.current.delete(noticeKey)
  }

  async function apply(id: string, change: Change) {
    const { cell, undo } = change
    const mark = (step: SaveState['step']) => setSaves((all) => ({ ...all, [id]: { cell, step } }))
    const noticeKey = `${id}:${change.key}`
    closeUndo(noticeKey)
    mark('saving')
    try {
      const { ok, message, savedAt } = await change.save()
      if (ok && change.voids) closeUndo(`${id}:${change.voids}`)
      await router.invalidate({ sync: true })
      if (id === viewerId) await refreshViewer()
      startTransition(() => mark(ok ? 'saved' : message === ROLE_UNCONFIRMED ? 'unsure' : 'failed'))
      const notice = await notify(
        ok ? 'success' : 'error',
        ok ? change.done : message,
        ok && undo
          ? {
              label: '되돌리기',
              onClick: () => void save(id, { ...undo, save: () => undo.save(savedAt) }),
              keepFocus: true,
            }
          : undefined,
      )
      if (ok && undo) undoNotices.current.set(noticeKey, notice)
      return ok
    } catch {
      mark('unsure')
      void notify('error', change.unsure)
      return false
    }
  }

  function save(id: string, change: Change) {
    const before = queue.current.get(id)
    const run = before ? before.then(() => apply(id, change)) : apply(id, change)
    queue.current.set(id, run)
    void run.then(() => {
      if (queue.current.get(id) === run) queue.current.delete(id)
    })
    return run
  }

  return { saves, save }
}
