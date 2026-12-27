export function pageHead(title?: string) {
  return { meta: [{ title: title ? `${title} · 두레인` : '두레인' }] }
}
