export function formData(data: unknown) {
  if (!(data instanceof FormData)) throw new Error('잘못된 요청이에요.')
  return data
}

export function toFormData(entries: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(entries)) data.set(key, value)
  return data
}
