import type { MouseEvent as ReactMouseEvent } from 'react'

type NotifyAction = { label: string; onClick: () => void; keepFocus?: boolean }

const DOUBLE_TAP_MS = 500
const DOUBLE_TAP_PX = 30
const TYPING = 'input, textarea, [contenteditable="true"]'

function focusAction() {
  if (document.activeElement?.matches(TYPING)) return
  document.querySelector<HTMLElement>('[data-sonner-toast][data-front="true"] [data-action]')?.focus()
}

let lastTap = { x: 0, y: 0, at: -Infinity }

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    ({ target, clientX, clientY, timeStamp }) => {
      if (target instanceof Element && target.closest('[data-sonner-toast]')) return
      lastTap = { x: clientX, y: clientY, at: timeStamp }
    },
    true,
  )
}

function isSecondTap({ detail, clientX, clientY, timeStamp }: MouseEvent) {
  const near = Math.hypot(clientX - lastTap.x, clientY - lastTap.y) < DOUBLE_TAP_PX
  return detail > 0 && near && timeStamp - lastTap.at < DOUBLE_TAP_MS
}

export async function notify(kind: 'success' | 'error' | 'warning', message: string, action?: NotifyAction) {
  const { toast } = await import('sonner')
  function press(event: ReactMouseEvent) {
    if (isSecondTap(event.nativeEvent)) event.preventDefault()
    else action?.onClick()
  }
  const id = toast[kind](message, action && { action: { label: action.label, onClick: press }, duration: 10_000 })
  if (action && !action.keepFocus) setTimeout(focusAction, 100)
  return id
}

export async function dismissNotice(id: string | number) {
  const { toast } = await import('sonner')
  toast.dismiss(id)
}
