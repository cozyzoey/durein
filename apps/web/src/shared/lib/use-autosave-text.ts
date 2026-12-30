import { useEffect, useRef, useState } from 'react'

export function useAutosaveText(value: string, onSave: (next: string) => Promise<boolean>) {
  const [edited, setEdited] = useState<string | null>(null)
  const [refused, setRefused] = useState<{ text: string; value: string } | null>(null)
  const saving = useRef<{ text: string } | null>(null)
  const commitLatest = useRef(() => {})
  const dirty = edited !== null && edited !== value

  function reset(sent = edited) {
    setRefused(null)
    setEdited((current) => (current === sent ? null : current))
  }

  async function commit({ again = false } = {}) {
    if (edited === null || saving.current?.text === edited) return true
    if (!saving.current && !dirty) {
      reset()
      return true
    }
    if (refused && !again && (refused.text === edited || refused.value !== value)) return false
    const mine = { text: edited }
    saving.current = mine
    const ok = await onSave(edited)
    const latest = saving.current === mine
    if (latest) saving.current = null
    if (!ok) setRefused({ text: mine.text, value })
    else if (latest) reset(mine.text)
    return ok
  }

  useEffect(() => {
    commitLatest.current = () => void commit()
  })

  useEffect(() => {
    if (edited === null) return
    function saveWhenHidden() {
      if (document.visibilityState === 'hidden') commitLatest.current()
    }
    function warn(event: BeforeUnloadEvent) {
      if (!dirty && !saving.current) return
      commitLatest.current()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('beforeunload', warn)
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('beforeunload', warn)
    }
  }, [edited, dirty])

  useEffect(() => () => commitLatest.current(), [])

  return { draft: edited ?? value, setDraft: setEdited, dirty, refused: refused !== null && dirty, commit, reset }
}
