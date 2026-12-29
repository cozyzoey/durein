type NotifyAction = { label: string; onClick: () => void }

export async function notify(kind: 'success' | 'error' | 'warning', message: string, action?: NotifyAction) {
  const { toast } = await import('sonner')
  toast[kind](message, action && { action, duration: 10_000 })
}
