import { useEffect, useRef, useState } from 'react'

export function useAutosaveText(
  value: string,
  onSave: (next: string, seen: string) => Promise<boolean>,
  tidy = (text: string) => text,
) {
  const [edited, setEdited] = useState<string | null>(null)
  const [refused, setRefused] = useState<{ text: string; value: string } | null>(null)
  const saving = useRef<{ text: string; sent: string } | null>(null)
  const base = useRef(value)
  const commitLatest = useRef(() => {})
  const dirty = edited !== null && edited !== value

  function setDraft(text: string) {
    if (edited === null) base.current = saving.current?.sent ?? value
    setEdited(text)
  }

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
    const sent = tidy(edited)
    const seen = refused ? value : base.current
    const mine = { text: edited, sent }
    saving.current = mine
    base.current = sent
    const ok = sent === seen || (await onSave(sent, seen))
    const latest = saving.current === mine
    if (latest) saving.current = null
    if (!ok) setRefused({ text: mine.text, value: seen })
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

  return { draft: edited ?? value, setDraft, dirty, refused: refused !== null && dirty, commit, reset }
}
