'use client'

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'

export const MM = 96 / 25.4

export function ScaledBox({
  width,
  height,
  maxScale = 1,
  children,
}: {
  width: number
  height: number
  maxScale?: number
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      setScale(Math.min(maxScale, entry.contentRect.width / width))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [width, maxScale])

  return (
    <div ref={ref} className="w-full">
      <div style={{ height: height * scale, visibility: scale ? 'visible' : 'hidden' }}>
        <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
      </div>
    </div>
  )
}
