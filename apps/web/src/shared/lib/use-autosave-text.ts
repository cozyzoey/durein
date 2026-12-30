import { useEffect, useRef, useState } from 'react'

type Refused = { text: string; value: string }

export function useAutosaveText(
  value: string,
  onSave: (next: string, seen: string) => Promise<boolean>,
  tidy = (text: string) => text,
) {
  const [edited, setEdited] = useState<string | null>(null)
  const [refused, setRefused] = useState<Refused | null>(null)
  const live = useRef({
    text: null as string | null,
    base: value,
    wanted: null as string | null,
    refused: null as Refused | null,
    saving: null as Promise<boolean> | null,
  })
  const latest = useRef({ onSave, commit: () => {} })
  const dirty = edited !== null && edited !== value

  function edit(text: string | null) {
    live.current.text = text
    setEdited(text)
  }

  function refuse(next: Refused | null) {
    live.current.refused = next
    setRefused(next)
  }

  function setDraft(text: string) {
    if (live.current.text === null && !live.current.saving) {
      live.current.base = value
      refuse(null)
    }
    edit(text)
  }

  function reset() {
    live.current.wanted = null
    refuse(null)
    edit(null)
  }

  async function saveInOrder() {
    await Promise.resolve()
    const now = live.current
    let ok = true
    while (now.wanted !== null && now.wanted === now.text) {
      const text = now.wanted
      const seen = now.base
      const sent = tidy(text)
      now.wanted = null
      ok = sent === seen || (await latest.current.onSave(sent, seen))
      if (ok) now.base = sent
      refuse(ok ? null : { text, value: seen })
      if (now.text !== text) continue
      now.wanted = null
      if (ok) edit(null)
    }
    now.saving = null
    return ok
  }

  async function commit({ again = false } = {}) {
    const now = live.current
    if (now.text === null) return now.saving ?? true
    if (!now.saving) {
      if (now.text === value) {
        reset()
        return true
      }
      const { refused: last } = now
      if (last && !again && (last.text === now.text || last.value !== value)) return false
      if (last) now.base = value
    }
    now.wanted = now.text
    now.saving ??= saveInOrder()
    return now.saving
  }

  useEffect(() => {
    latest.current = { onSave, commit: () => void commit() }
  })

  useEffect(() => {
    if (edited === null) return
    function saveWhenHidden() {
      if (document.visibilityState === 'hidden') latest.current.commit()
    }
    function warn(event: BeforeUnloadEvent) {
      if (!dirty && !live.current.saving) return
      latest.current.commit()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('beforeunload', warn)
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('beforeunload', warn)
    }
  }, [edited, dirty])

  useEffect(() => () => latest.current.commit(), [])

  return { draft: edited ?? value, setDraft, dirty, refused: refused !== null && dirty, commit, reset }
}
