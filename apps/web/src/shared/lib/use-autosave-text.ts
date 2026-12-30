import { useEffect, useRef, useState } from 'react'

export function useAutosaveText(value: string, onSave: (next: string) => Promise<boolean>) {
  const [edited, setEdited] = useState<string | null>(null)
  const saving = useRef<string | null>(null)
  const commitLatest = useRef(() => {})
  const dirty = edited !== null && edited !== value

  function reset(sent = edited) {
    setEdited((current) => (current === sent ? null : current))
  }

  async function commit() {
    if (edited === null || saving.current === edited) return true
    if (!dirty) {
      reset()
      return true
    }
    saving.current = edited
    const ok = await onSave(edited)
    if (saving.current === edited) saving.current = null
    if (ok) reset()
    return ok
  }

  useEffect(() => {
    commitLatest.current = () => void commit()
  })

  useEffect(() => {
    if (!dirty) return
    function saveWhenHidden() {
      if (document.visibilityState === 'hidden') commitLatest.current()
    }
    function warn(event: BeforeUnloadEvent) {
      commitLatest.current()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('beforeunload', warn)
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty])

  useEffect(() => () => commitLatest.current(), [])

  return { draft: edited ?? value, setDraft: setEdited, dirty, commit, reset }
}
