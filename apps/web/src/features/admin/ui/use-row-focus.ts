import { type FocusEvent, useEffect, useRef } from 'react'

export function useRowFocus(saving: boolean) {
  const ref = useRef<HTMLLIElement>(null)
  const last = useRef<{ target: HTMLElement; cell: string } | null>(null)

  useEffect(() => {
    if (saving || !last.current || document.activeElement !== document.body) return
    const { target, cell } = last.current
    const area = ref.current?.querySelector<HTMLElement>(`[data-cell="${cell}"]`)
    const next = target.isConnected
      ? target
      : (area?.querySelector<HTMLElement>('[data-state=on]') ?? area?.querySelector<HTMLElement>('button'))
    next?.focus({ preventScroll: true })
  }, [saving])

  function onFocusCapture({ target }: FocusEvent<HTMLElement>) {
    const cell = target.closest<HTMLElement>('[data-cell]')?.dataset.cell
    if (cell) last.current = { target, cell }
  }

  return { ref, onFocusCapture }
}
