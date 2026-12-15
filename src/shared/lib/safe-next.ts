export function safeNext(value: string | null | undefined, fallback = '/bulletins') {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  return value
}
