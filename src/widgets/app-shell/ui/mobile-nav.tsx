import { type RefObject, useEffect, useRef, useState } from 'react'

import { AppLink } from '@/shared/ui/app-link'
import { cn } from '@/shared/lib/utils'

import { type ShellNavItem, useIsActive } from './nav-links'

const FILTER_ID = 'mobile-nav-glass'

function pillMap(width: number, height: number, band: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const image = ctx.createImageData(width, height)
  const radius = height / 2
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - Math.min(Math.max(x + 0.5, radius), width - radius)
      const dy = y + 0.5 - radius
      const dist = Math.hypot(dx, dy) || 1
      const t = Math.max(0, 1 - (radius - dist) / band) ** 2
      const i = (y * width + x) * 4
      image.data[i] = 128 + (dx / dist) * t * 127
      image.data[i + 1] = 128 + (dy / dist) * t * 127
      image.data[i + 2] = 128
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return { url: canvas.toDataURL(), width, height }
}

function useRefractionMap(ref: RefObject<HTMLElement | null>) {
  const [map, setMap] = useState<ReturnType<typeof pillMap>>(null)
  useEffect(() => {
    if (!ref.current || !('userAgentData' in navigator)) return
    const { width, height } = ref.current.getBoundingClientRect()
    setMap(pillMap(Math.round(width), Math.round(height), 14))
  }, [ref])
  return map
}

export function MobileNav({ items }: { items: ShellNavItem[] }) {
  const isActive = useIsActive()
  const nav = useRef<HTMLElement>(null)
  const map = useRefractionMap(nav)
  const primary = items.filter((item) => item.primary)
  const index = primary.findIndex((item) => isActive(item.match))
  return (
    <nav
      ref={nav}
      style={map ? { backdropFilter: `url(#${FILTER_ID}) saturate(1.8)` } : undefined}
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex -translate-x-1/2 rounded-full border border-white/70 bg-white/70 p-1 shadow-[inset_1px_1px_0_rgb(255_255_255/0.9),inset_-1px_-1px_0_rgb(25_31_40/0.06),0_0_0_0.5px_rgb(25_31_40/0.08),0_2px_12px_rgb(25_31_40/0.08)] backdrop-blur-[1px] backdrop-saturate-[1.8] md:hidden"
    >
      {map && (
        <svg aria-hidden className="absolute size-0">
          <filter
            id={FILTER_ID}
            x="0"
            y="0"
            width={map.width}
            height={map.height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={map.url} x="0" y="0" width={map.width} height={map.height} result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={-28} xChannelSelector="R" yChannelSelector="G" result="bent" />
            <feGaussianBlur in="bent" stdDeviation="0.5" />
          </filter>
        </svg>
      )}
      <span
        aria-hidden
        className={cn(
          'absolute top-1 left-1 h-12 w-17 rounded-full bg-highlight transition-[translate,opacity] duration-400 ease-[cubic-bezier(0.32,1.25,0.5,1)] motion-reduce:transition-none',
          index < 0 && 'opacity-0',
        )}
        style={{ translate: `${Math.max(index, 0) * 100}% 0` }}
      />
      {primary.map((item, i) => (
        <AppLink
          key={item.href}
          href={item.href}
          aria-label={item.label}
          aria-current={i === index ? 'page' : undefined}
          className={cn(
            'press relative flex h-12 w-17 items-center justify-center rounded-full text-muted-foreground/80 transition-colors duration-300',
            i === index && 'text-primary [&_svg]:stroke-[2.4]',
          )}
        >
          {item.icon}
        </AppLink>
      ))}
    </nav>
  )
}
