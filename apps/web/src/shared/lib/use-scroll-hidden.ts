import { useEffect, useState } from 'react'

export function useScrollHidden(offset = 120, delta = 8) {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let last = window.scrollY
    let frame = 0
    function update() {
      frame = 0
      const y = window.scrollY
      if (y < offset) setHidden(false)
      else if (y - last > delta) setHidden(true)
      else if (last - y > delta) setHidden(false)
      else return
      last = y
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [offset, delta])

  return hidden
}
