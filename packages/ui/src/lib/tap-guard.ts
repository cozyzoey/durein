import { useEffect } from 'react'

const CLICK_AFTER_TOUCH_MS = 500
const MOMENTUM_GAP_MS = 100

export function createTapGuard(target: EventTarget) {
  let blocked = false
  let endedAt = 0

  function stop(e: Event) {
    if (!blocked || e.timeStamp - endedAt > CLICK_AFTER_TOUCH_MS) return
    e.preventDefault()
    e.stopPropagation()
  }

  target.addEventListener('mousedown', stop, true)
  target.addEventListener('click', stop, true)
  return {
    block(next: boolean) {
      blocked = next
    },
    end(e: TouchEvent) {
      endedAt = e.timeStamp
    },
    remove() {
      target.removeEventListener('mousedown', stop, true)
      target.removeEventListener('click', stop, true)
    },
  }
}

export function useMomentumTapGuard() {
  useEffect(() => {
    const guard = createTapGuard(window)
    const options = { capture: true, passive: true }
    let touching = false
    let dragged: EventTarget | null = null
    let movedAt = -Infinity

    function onStart(e: TouchEvent) {
      const gliding = dragged instanceof Node && dragged.contains(e.target as Node)
      guard.block(gliding && e.timeStamp - movedAt < MOMENTUM_GAP_MS)
      touching = true
      dragged = null
      movedAt = -Infinity
    }
    function onScroll(e: Event) {
      if (touching) dragged = e.target
      else if (e.target === dragged) {
        if (e.timeStamp - movedAt < MOMENTUM_GAP_MS) movedAt = e.timeStamp
        else dragged = null
      }
    }
    function onEnd(e: TouchEvent) {
      touching = e.touches.length > 0
      movedAt = e.timeStamp
      guard.end(e)
    }

    window.addEventListener('touchstart', onStart, options)
    window.addEventListener('scroll', onScroll, options)
    window.addEventListener('touchend', onEnd, options)
    window.addEventListener('touchcancel', onEnd, options)
    return () => {
      guard.remove()
      window.removeEventListener('touchstart', onStart, options)
      window.removeEventListener('scroll', onScroll, options)
      window.removeEventListener('touchend', onEnd, options)
      window.removeEventListener('touchcancel', onEnd, options)
    }
  }, [])
}
