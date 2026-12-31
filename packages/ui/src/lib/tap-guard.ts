import { useEffect } from 'react'

const DRAG_PX = 10
const MOMENTUM_GAP_MS = 100
const CLICK_AFTER_TOUCH_MS = 500

let blocked = false

export function blockThisTap() {
  blocked = true
}

function holds(outer: EventTarget | null, inner: EventTarget | null) {
  return outer instanceof Node && inner instanceof Node && outer.contains(inner)
}

export function useTapGuard() {
  useEffect(() => {
    const listening = new AbortController()
    const options = { capture: true, passive: true, signal: listening.signal }
    let origin = { x: 0, y: 0 }
    let touching = false
    let endedAt = -Infinity
    let pressed: EventTarget | null = null
    let moved = false
    let glider: EventTarget | null = null
    let glidedAt = -Infinity

    function checkDistance(e: TouchEvent) {
      const { clientX, clientY } = e.changedTouches[0]
      if (Math.hypot(clientX - origin.x, clientY - origin.y) >= DRAG_PX) moved = blocked = true
    }
    function onTouchStart(e: TouchEvent) {
      blocked = e.touches.length > 1 || (holds(glider, e.target) && e.timeStamp - glidedAt < MOMENTUM_GAP_MS)
      origin = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY }
      touching = true
      pressed = e.target
      moved = false
      glider = null
      glidedAt = -Infinity
    }
    function onTouchEnd(e: TouchEvent) {
      checkDistance(e)
      touching = e.touches.length > 0
      endedAt = e.timeStamp
    }
    function onScroll(e: Event) {
      if (touching || !moved || !holds(e.target, pressed)) return
      if (e.timeStamp - Math.max(endedAt, glidedAt) >= MOMENTUM_GAP_MS) return
      glider = e.target
      glidedAt = e.timeStamp
    }
    function onOtherInput(e: PointerEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent || e.pointerType === 'mouse') blocked = false
    }
    function stop(e: MouseEvent) {
      if (!blocked || e.timeStamp - endedAt > CLICK_AFTER_TOUCH_MS) return
      e.preventDefault()
      e.stopPropagation()
    }

    window.addEventListener('touchstart', onTouchStart, options)
    window.addEventListener('touchmove', checkDistance, options)
    window.addEventListener('touchend', onTouchEnd, options)
    window.addEventListener('touchcancel', onTouchEnd, options)
    window.addEventListener('scroll', onScroll, options)
    window.addEventListener('pointerdown', onOtherInput, options)
    window.addEventListener('keydown', onOtherInput, options)
    window.addEventListener('mousedown', stop, { capture: true, signal: listening.signal })
    window.addEventListener('click', stop, { capture: true, signal: listening.signal })
    return () => listening.abort()
  }, [])
}
