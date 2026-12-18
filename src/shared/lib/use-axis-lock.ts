import { type RefObject, useEffect } from 'react'

export function useAxisLock(ref: RefObject<HTMLElement | null>, slop = 4) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const target = el
    let start: { x: number; y: number } | null = null

    function release() {
      target.style.overflowX = ''
      target.style.overflowY = ''
    }
    function onStart(e: TouchEvent) {
      release()
      const t = e.touches[0]
      start = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
    }
    function onMove(e: TouchEvent) {
      if (!start || e.touches.length !== 1) return
      const dx = Math.abs(e.touches[0].clientX - start.x)
      const dy = Math.abs(e.touches[0].clientY - start.y)
      if (Math.max(dx, dy) < slop) return
      if (dx > dy) target.style.overflowY = 'hidden'
      else target.style.overflowX = 'hidden'
      start = null
    }

    target.addEventListener('touchstart', onStart, { passive: true })
    target.addEventListener('touchmove', onMove, { passive: true })
    target.addEventListener('scrollend', release)
    return () => {
      target.removeEventListener('touchstart', onStart)
      target.removeEventListener('touchmove', onMove)
      target.removeEventListener('scrollend', release)
      release()
    }
  }, [ref, slop])
}
