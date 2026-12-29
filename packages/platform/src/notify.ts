type NotifyAction = { label: string; onClick: () => void }

const TYPING = 'input, textarea, [contenteditable="true"]'

function focusAction() {
  if (document.activeElement?.matches(TYPING)) return
  document.querySelector<HTMLElement>('[data-sonner-toast][data-front="true"] [data-action]')?.focus()
}

export async function notify(kind: 'success' | 'error' | 'warning', message: string, action?: NotifyAction) {
  const { toast } = await import('sonner')
  toast[kind](message, action && { action, duration: 10_000 })
  if (action) setTimeout(focusAction, 100)
}
