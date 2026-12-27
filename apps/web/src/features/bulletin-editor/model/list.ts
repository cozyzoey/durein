export function moveItem<T>(list: T[], index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item)
  return next
}

export function replaceItem<T>(list: T[], index: number, item: T) {
  const next = [...list]
  next[index] = item
  return next
}

export function removeItem<T>(list: T[], index: number) {
  return list.filter((_, i) => i !== index)
}

export function insertItem<T>(list: T[], index: number, item: T) {
  const next = [...list]
  next.splice(index, 0, item)
  return next
}
