type NotifyAction = { label: string; onClick: () => void; keepFocus?: boolean }

const DOUBLE_TAP_MS = 300
const TYPING = 'input, textarea, [contenteditable="true"]'

function focusAction() {
  if (document.activeElement?.matches(TYPING)) return
  document.querySelector<HTMLElement>('[data-sonner-toast][data-front="true"] [data-action]')?.focus()
}

export async function notify(kind: 'success' | 'error' | 'warning', message: string, action?: NotifyAction) {
  const { toast } = await import('sonner')
  const shownAt = Date.now()
  function press(event: { preventDefault: () => void }) {
    if (Date.now() - shownAt < DOUBLE_TAP_MS) event.preventDefault()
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
