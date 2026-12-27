import { useSyncExternalStore } from 'react'

import { useViewer } from '@durein/platform/use-viewer'

const KEY = 'durein:my-name'
const listeners = new Set<() => void>()

function read() {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function saveMyName(name: string) {
  try {
    if (name) localStorage.setItem(KEY, name)
    else localStorage.removeItem(KEY)
  } catch {
    return
  }
  for (const listener of listeners) listener()
}

export function useMyName() {
  const { viewer } = useViewer()
  const local = useSyncExternalStore(subscribe, read, () => '')
  const fromAccount = viewer.userId ? viewer.displayName.trim() : ''
  return { name: fromAccount || local.trim(), fromAccount: Boolean(fromAccount) }
}
