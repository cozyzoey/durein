
import { useCallback, useRef, useState } from 'react'

const LIMIT = 60

export function useHistory<T>(initial: T) {
  const [value, setValue] = useState(initial)
  const past = useRef<T[]>([])
  const future = useRef<T[]>([])
  const lastPush = useRef(0)

  const set = useCallback((updater: (prev: T) => T, coalesce = false) => {
    setValue((prev) => {
      const next = updater(prev)
      if (next === prev) return prev
      const now = Date.now()
      if (!coalesce || now - lastPush.current > 800) {
        past.current = [...past.current.slice(-LIMIT + 1), prev]
      }
      lastPush.current = now
      future.current = []
      return next
    })
  }, [])

  const undo = useCallback(() => {
    setValue((prev) => {
      const last = past.current.at(-1)
      if (!last) return prev
      past.current = past.current.slice(0, -1)
      future.current = [prev, ...future.current]
      return last
    })
  }, [])

  const redo = useCallback(() => {
    setValue((prev) => {
      const [next, ...rest] = future.current
      if (!next) return prev
      future.current = rest
      past.current = [...past.current, prev]
      return next
    })
  }, [])

  return { value, set, undo, redo }
}
