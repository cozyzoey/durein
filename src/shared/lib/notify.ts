export async function notify(kind: 'success' | 'error' | 'warning', message: string) {
  const { toast } = await import('sonner')
  toast[kind](message)
}
