export function newId() {
  return crypto.randomUUID().slice(0, 8)
}
