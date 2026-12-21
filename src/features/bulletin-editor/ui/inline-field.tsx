import { type KeyboardEvent, useEffect, useLayoutEffect, useRef } from 'react'

let pendingFocus: { key: string; at: 'start' | 'end' } | null = null

export function focusField(key: string, at: 'start' | 'end' = 'end') {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-field="${CSS.escape(key)}"]`)
    if (el) placeCaret(el, at)
    else pendingFocus = { key, at }
  })
}

function placeCaret(el: HTMLElement, at: 'start' | 'end') {
  el.focus({ preventScroll: true })
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(at === 'start')
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

function caretAtStart(el: HTMLElement) {
  const selection = window.getSelection()
  if (!selection?.rangeCount || !selection.isCollapsed) return false
  const range = selection.getRangeAt(0).cloneRange()
  range.setStart(el, 0)
  return range.toString().length === 0
}

export function InlineField({
  fieldKey,
  value,
  onChange,
  multiline = false,
  placeholder,
  onEnter,
  onRemove,
  autoFocus = false,
  onBlur,
}: {
  fieldKey: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  placeholder?: string
  onEnter?: () => void
  onRemove?: () => void
  autoFocus?: boolean
  onBlur?: () => void
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el && el.textContent !== value) el.textContent = value
  }, [value])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (autoFocus) placeCaret(el, 'end')
    if (pendingFocus?.key === fieldKey) {
      placeCaret(el, pendingFocus.at)
      pendingFocus = null
    }
  }, [fieldKey, autoFocus])

  function read(el: HTMLElement) {
    const text = el.textContent ?? ''
    return multiline ? text : text.replace(/\s*\n\s*/g, ' ')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const el = event.currentTarget
    if (event.key === 'Escape') {
      el.blur()
      return
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && (!multiline || !event.shiftKey)) {
      if (multiline && !onEnter) return
      event.preventDefault()
      onEnter?.()
      return
    }
    if (event.key === 'Backspace' && onRemove && !el.textContent && caretAtStart(el)) {
      event.preventDefault()
      onRemove()
    }
  }

  return (
    <span
      ref={ref}
      role="textbox"
      aria-label={placeholder ?? '입력'}
      aria-multiline={multiline || undefined}
      tabIndex={0}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      data-field={fieldKey}
      data-placeholder={placeholder}
      onInput={(event) => onChange(read(event.currentTarget))}
      onKeyDown={handleKeyDown}
      onBlur={onBlur}
    />
  )
}
