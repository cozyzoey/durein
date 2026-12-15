'use client'

import { useCallback, useRef, useState } from 'react'

import type { BulletinDoc } from '@/entities/bulletin/model/types'

const LIMIT = 60

export function useDocHistory(initial: BulletinDoc) {
  const [doc, setDocState] = useState(initial)
  const past = useRef<BulletinDoc[]>([])
  const future = useRef<BulletinDoc[]>([])
  const lastPush = useRef(0)

  const setDoc = useCallback((updater: (prev: BulletinDoc) => BulletinDoc, coalesce = false) => {
    setDocState((prev) => {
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
    setDocState((prev) => {
      const last = past.current.at(-1)
      if (!last) return prev
      past.current = past.current.slice(0, -1)
      future.current = [prev, ...future.current]
      return last
    })
  }, [])

  const redo = useCallback(() => {
    setDocState((prev) => {
      const [next, ...rest] = future.current
      if (!next) return prev
      future.current = rest
      past.current = [...past.current, prev]
      return next
    })
  }, [])

  return { doc, setDoc, undo, redo }
}
