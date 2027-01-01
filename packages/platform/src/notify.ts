import type { MouseEvent as ReactMouseEvent } from 'react'

export type Tap = { x: number; y: number; at: number }

type NotifyAction = { label: string; onClick: () => void; keepFocus?: boolean; startedBy?: Tap }

export const DOUBLE_TAP_MS = 500
const DOUBLE_TAP_PX = 30
const TYPING = 'input, textarea, [contenteditable="true"]'

function focusAction() {
  if (document.activeElement?.matches(TYPING)) return
  document.querySelector<HTMLElement>('[data-sonner-toast][data-front="true"] [data-action]')?.focus()
}

let lastTap: Tap | undefined
let byKeyboard = false

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    ({ clientX, clientY, timeStamp }) => {
      byKeyboard = false
      lastTap = { x: clientX, y: clientY, at: timeStamp }
    },
    true,
  )
  document.addEventListener('keydown', () => (byKeyboard = true), true)
}

export function usingKeyboard() {
  return byKeyboard
}

export function currentTap() {
  return lastTap
}

function isSecondTap({ detail, clientX, clientY, timeStamp }: MouseEvent, firstTap: Tap) {
  const near = Math.hypot(clientX - firstTap.x, clientY - firstTap.y) < DOUBLE_TAP_PX
  return detail > 0 && near && timeStamp - firstTap.at < DOUBLE_TAP_MS
}

export function skipSecondTap(startedBy: Tap | undefined, run: () => void) {
  return (event: ReactMouseEvent) => {
    if (startedBy && isSecondTap(event.nativeEvent, startedBy)) event.preventDefault()
    else run()
  }
}

export async function notify(kind: 'success' | 'error' | 'warning', message: string, action?: NotifyAction) {
  const { toast } = await import('sonner')
  const id = toast[kind](
    message,
    action && {
      action: { label: action.label, onClick: skipSecondTap(action.startedBy, action.onClick) },
      duration: 10_000,
    },
  )
  if (action && !action.keepFocus) setTimeout(focusAction, 100)
  return id
}

export async function dismissNotice(id: string | number) {
  const { toast } = await import('sonner')
  toast.dismiss(id)
}
