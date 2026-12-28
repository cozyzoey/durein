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
