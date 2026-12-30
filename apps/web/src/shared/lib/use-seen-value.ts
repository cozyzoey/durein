import { useRef } from 'react'

export function useSeenValue() {
  const sent = useRef(new Map<string, string>())

  return async function send(key: string, shown: string, value: string, run: (seen: string) => Promise<boolean>) {
    const seen = sent.current.get(key) ?? shown
    if (seen === value) return true
    sent.current.set(key, value)
    const ok = await run(seen)
    if (sent.current.get(key) === value) sent.current.delete(key)
    return ok
  }
}
