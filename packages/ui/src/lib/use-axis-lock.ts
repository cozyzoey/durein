import { type RefObject, useEffect } from 'react'

const SLOP = 6
const FRICTION = 0.998
const MIN_SPEED = 0.02
const STALE_MS = 60

export function useAxisLock(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const target = el
    let origin: { x: number; y: number } | null = null
    let last = { x: 0, y: 0, t: 0 }
    let axis: 'x' | 'y' | null = null
    let velocity = 0
    let frame = 0
    let position = 0
    let swallowClick = false
    let chained = false

    function scrollAlong(delta: number) {
      const max = axis === 'x' ? target.scrollWidth - target.clientWidth : target.scrollHeight - target.clientHeight
      const wanted = position + delta
      position = Math.min(Math.max(wanted, 0), max)
      if (axis === 'x') target.scrollLeft = position
      else {
        target.scrollTop = position
        if (chained) window.scrollBy({ top: wanted - position, behavior: 'instant' })
      }
      return position > 0 && position < max
    }
    function glide(prev: number) {
      frame = requestAnimationFrame((now) => {
        const dt = now - prev
        const moving = scrollAlong(velocity * dt)
        velocity *= FRICTION ** dt
        if (moving && Math.abs(velocity) > MIN_SPEED) glide(now)
        else frame = 0
      })
    }
    function onStart(e: TouchEvent) {
      swallowClick = frame !== 0
      cancelAnimationFrame(frame)
      frame = 0
      const t = e.touches[0]
      origin = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
      last = { x: t.clientX, y: t.clientY, t: e.timeStamp }
      axis = null
      velocity = 0
    }
    function onMove(e: TouchEvent) {
      if (!origin || e.touches.length !== 1) return
      if (e.cancelable) e.preventDefault()
      const t = e.touches[0]
      if (!axis) {
        const dx = Math.abs(t.clientX - origin.x)
        const dy = Math.abs(t.clientY - origin.y)
        if (Math.max(dx, dy) < SLOP) return
        axis = dx > dy ? 'x' : 'y'
        position = axis === 'x' ? target.scrollLeft : target.scrollTop
        chained = getComputedStyle(target).overscrollBehaviorY === 'auto'
      }
      const delta = axis === 'x' ? last.x - t.clientX : last.y - t.clientY
      const dt = Math.max(e.timeStamp - last.t, 1)
      velocity = 0.8 * (delta / dt) + 0.2 * velocity
      scrollAlong(delta)
      last = { x: t.clientX, y: t.clientY, t: e.timeStamp }
    }
    function onEnd(e: TouchEvent) {
      if (!axis || e.touches.length > 0) return
      if (e.timeStamp - last.t < STALE_MS) glide(performance.now())
      origin = null
    }
    function onClick(e: MouseEvent) {
      if (!swallowClick) return
      swallowClick = false
      e.preventDefault()
      e.stopPropagation()
    }

    target.style.touchAction = 'pinch-zoom'
    target.addEventListener('touchstart', onStart, { passive: true })
    target.addEventListener('touchmove', onMove, { passive: false })
    target.addEventListener('touchend', onEnd, { passive: true })
    target.addEventListener('touchcancel', onEnd, { passive: true })
    target.addEventListener('click', onClick, true)
    return () => {
      cancelAnimationFrame(frame)
      target.style.touchAction = ''
      target.removeEventListener('touchstart', onStart)
      target.removeEventListener('touchmove', onMove)
      target.removeEventListener('touchend', onEnd)
      target.removeEventListener('touchcancel', onEnd)
      target.removeEventListener('click', onClick, true)
    }
  }, [ref])
}
