import { useRef } from 'react'

export function useSeenValue() {
  const sent = useRef(new Map<string, { value: string }>())

  return async function send(key: string, shown: string, value: string, run: (seen: string) => Promise<boolean>) {
    const seen = sent.current.get(key)?.value ?? shown
    if (seen === value) return true
    const mine = { value }
    sent.current.set(key, mine)
    const ok = await run(seen)
    if (sent.current.get(key) === mine) sent.current.delete(key)
    return ok
  }
}
