import { useCallback, useState } from 'react'

const LIMIT = 60
const COALESCE_MS = 800

type History<T> = { past: T[]; present: T; future: T[]; at: number }

export function useHistory<T>(initial: T) {
  const [state, setState] = useState<History<T>>({ past: [], present: initial, future: [], at: 0 })

  const set = useCallback((updater: (prev: T) => T, coalesce = false) => {
    const now = Date.now()
    setState((s) => {
      const next = updater(s.present)
      if (next === s.present) return s
      const push = !coalesce || now - s.at > COALESCE_MS
      return { past: push ? [...s.past.slice(-LIMIT + 1), s.present] : s.past, present: next, future: [], at: now }
    })
  }, [])

  const undo = useCallback(() => {
    setState((s) => {
      const last = s.past.at(-1)
      if (last === undefined) return s
      return { past: s.past.slice(0, -1), present: last, future: [s.present, ...s.future], at: 0 }
    })
  }, [])

  const redo = useCallback(() => {
    setState((s) => {
      const [next, ...rest] = s.future
      if (next === undefined) return s
      return { past: [...s.past, s.present], present: next, future: rest, at: 0 }
    })
  }, [])

  return { value: state.present, set, undo, redo }
}
