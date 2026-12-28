import { type RefObject, useEffect, useRef } from 'react'

const KEY = 'bulletin-editor-split'
const MIN = 0.25
const MAX = 0.75
const DEFAULT = 0.5

function clamp(value: number) {
  return Math.min(MAX, Math.max(MIN, value))
}

function show(box: HTMLElement | null, handle: HTMLElement | null, value: number) {
  const next = clamp(value)
  const percent = Math.round(next * 1000) / 10
  box?.style.setProperty('--form-w', `${percent}%`)
  handle?.setAttribute('aria-valuenow', String(Math.round(percent)))
  return next
}

export function SplitHandle({ container }: { container: RefObject<HTMLDivElement | null> }) {
  const handle = useRef<HTMLDivElement>(null)
  const current = useRef(DEFAULT)

  function apply(value: number, persist: boolean) {
    current.current = show(container.current, handle.current, value)
    if (persist) localStorage.setItem(KEY, String(current.current))
  }

  useEffect(() => {
    const saved = Number(localStorage.getItem(KEY))
    current.current = show(container.current, handle.current, saved > 0 ? saved : DEFAULT)
  }, [container])

  function fromPointer(clientX: number) {
    const box = container.current?.getBoundingClientRect()
    if (!box?.width) return current.current
    return (clientX - box.left) / box.width
  }

  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label="입력과 미리보기 너비 조정"
      aria-valuemin={MIN * 100}
      aria-valuemax={MAX * 100}
      tabIndex={0}
      title="끌어서 너비 조정, 두 번 누르면 반반"
      className="group absolute inset-y-0 -left-2 z-20 flex w-4 cursor-col-resize touch-none justify-center outline-none max-lg:hidden"
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        container.current?.setAttribute('data-resizing', '')
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) apply(fromPointer(event.clientX), false)
      }}
      onPointerUp={(event) => {
        event.currentTarget.releasePointerCapture(event.pointerId)
        container.current?.removeAttribute('data-resizing')
        apply(current.current, true)
      }}
      onDoubleClick={() => apply(DEFAULT, true)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 0.1 : 0.02
        if (event.key === 'ArrowLeft') apply(current.current - step, true)
        else if (event.key === 'ArrowRight') apply(current.current + step, true)
        else if (event.key === 'Home') apply(MIN, true)
        else if (event.key === 'End') apply(MAX, true)
        else return
        event.preventDefault()
      }}
    >
      <span className="bg-primary h-full w-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100" />
      <span className="bg-background border-primary text-primary absolute top-1/2 flex h-12 w-4 -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-full border opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100">
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
      </span>
    </div>
  )
}

const HEIGHT_KEY = 'bulletin-editor-assist-height'

export function HeightHandle({ target }: { target: RefObject<HTMLDivElement | null> }) {
  const start = useRef<{ y: number; h: number } | null>(null)

  function setHeight(px: number, persist: boolean) {
    const el = target.current
    if (!el) return
    const max = (el.parentElement?.clientHeight ?? 800) - 160
    const next = Math.round(Math.min(max, Math.max(112, px)))
    el.style.setProperty('--assist-h', `${next}px`)
    if (persist) localStorage.setItem(HEIGHT_KEY, String(next))
  }

  useEffect(() => {
    const saved = Number(localStorage.getItem(HEIGHT_KEY))
    if (saved > 0) target.current?.style.setProperty('--assist-h', `${saved}px`)
  }, [target])

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="스타일 도우미 높이 조정"
      tabIndex={0}
      title="끌어서 높이 조정"
      className="group absolute inset-x-0 -top-2 z-20 flex h-4 cursor-row-resize touch-none items-center justify-center outline-none"
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        start.current = { y: event.clientY, h: target.current?.offsetHeight ?? 0 }
      }}
      onPointerMove={(event) => {
        if (start.current) setHeight(start.current.h + start.current.y - event.clientY, false)
      }}
      onPointerUp={(event) => {
        event.currentTarget.releasePointerCapture(event.pointerId)
        if (start.current) setHeight(target.current?.offsetHeight ?? 0, true)
        start.current = null
      }}
      onKeyDown={(event) => {
        const h = target.current?.offsetHeight ?? 0
        const step = event.shiftKey ? 80 : 24
        if (event.key === 'ArrowUp') setHeight(h + step, true)
        else if (event.key === 'ArrowDown') setHeight(h - step, true)
        else return
        event.preventDefault()
      }}
    >
      <span className="bg-primary h-0.5 w-full opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100" />
      <span className="bg-background border-primary text-primary absolute flex h-4 w-12 items-center justify-center gap-1 rounded-full border opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100">
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
      </span>
    </div>
  )
}
