export function keepIds(order: string[], ids: string[]) {
  const placed = new Set(order)
  const present = new Set(ids)
  const added = ids.filter((id) => !placed.has(id))
  if (added.length === 0 && order.every((id) => present.has(id))) return order
  return [...added, ...order.filter((id) => present.has(id))]
}
