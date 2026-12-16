export function formData(data: unknown) {
  if (!(data instanceof FormData)) throw new Error('잘못된 요청이에요.')
  return data
}
