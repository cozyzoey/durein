import { useSyncExternalStore } from 'react'

import { getViewer } from '../api/get-viewer'
import { ANONYMOUS, type Viewer } from './types'

type State = { viewer: Viewer; ready: boolean }

let state: State = { viewer: ANONYMOUS, ready: false }
let pending: Promise<void> | null = null
const listeners = new Set<() => void>()
const SERVER_STATE: State = { viewer: ANONYMOUS, ready: false }

function emit(next: State) {
  state = next
  for (const listener of listeners) listener()
}

export function refreshViewer() {
  pending = getViewer()
    .then((viewer) => emit({ viewer, ready: true }))
    .catch(() => emit({ viewer: ANONYMOUS, ready: true }))
  return pending
}

export function primeViewer(viewer: Viewer) {
  if (state.ready && state.viewer.userId === viewer.userId && state.viewer.role === viewer.role) return
  emit({ viewer, ready: true })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!state.ready && !pending) void refreshViewer()
  return () => listeners.delete(listener)
}

export function useViewer() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  )
}
