import { MousePointerClick, Sparkles, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  applyStyleOps,
  layoutSummary,
  type MeasuredLayout,
  restoreStyle,
  type StyleOp,
  type StyleSnapshot,
} from '@/entities/bulletin/model/style'
import { type BulletinDoc, PANEL_KEYS, PANEL_LABELS } from '@/entities/bulletin/model/types'
import { cn } from '@durein/ui/lib/utils'
import { Button } from '@durein/ui/button'
import { Markdown } from '@durein/ui/markdown'

import type { StyleEvent } from '../api/style-assist.server'

type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
  target?: string
  style?: { summary: string; ops: StyleOp[]; undo: StyleSnapshot | null; reverted: boolean }
  error?: string
}

const EXAMPLES = ['낮예배 면이 넘치지 않게 맞춰 줘', '본문 글자를 조금 키워 줘', '섬김표를 면 맨 아래에 붙여 줘']

function historyText(message: ChatMessage) {
  if (message.target) return `[고른 블록: ${message.target}]\n${message.text}`
  if (!message.style) return message.text
  const state = message.style.reverted ? '사용자가 되돌림' : message.style.undo ? '적용됨' : '적용 못 함'
  return `${message.text}\n\n[스타일 변경: ${message.style.summary} (${state})]`.trim()
}

export function StyleChat({
  doc,
  measured,
  setDoc,
  selected,
  clearSelected,
}: {
  doc: BulletinDoc
  measured: MeasuredLayout
  setDoc: (updater: (doc: BulletinDoc) => BulletinDoc) => void
  selected: { id: string; label: string } | null
  clearSelected: () => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const latest = useRef({ doc, measured })
  useEffect(() => {
    latest.current = { doc, measured }
  })

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  useEffect(() => () => abortRef.current?.abort(), [])

  function updateLast(update: (message: ChatMessage) => ChatMessage) {
    setMessages((prev) => [...prev.slice(0, -1), update(prev[prev.length - 1])])
  }

  function apply(summary: string, ops: StyleOp[]) {
    const result = applyStyleOps(latest.current.doc, ops)
    const ok = result.errors.length < ops.length
    if (ok) setDoc((current) => applyStyleOps(current, ops).doc)
    updateLast((m) => ({
      ...m,
      style: { summary, ops, undo: ok ? result.undo : null, reverted: false },
      error: result.errors.length ? result.errors.join(' ') : m.error,
    }))
  }

  function revert(index: number) {
    const snapshot = messages[index].style?.undo
    if (!snapshot) return
    setDoc((current) => restoreStyle(current, snapshot))
    setMessages((prev) =>
      prev.map((m, i) => (i === index && m.style ? { ...m, style: { ...m.style, reverted: true } } : m)),
    )
  }

  async function send(text: string) {
    const question = text.trim()
    if (!question || streaming) return
    const asked: ChatMessage = { role: 'user', text: question, target: selected?.label }
    const history = [...messages.filter((m) => m.text || m.style), asked]
    setMessages([...messages, asked, { role: 'assistant', text: '' }])
    setInput('')
    setStreaming(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const response = await fetch('/api/bulletin-style', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          layout: layoutSummary(latest.current.doc, latest.current.measured),
          selected: selected?.id ?? null,
          messages: history.slice(-30).map((m) => ({ role: m.role, text: historyText(m).slice(0, 4000) })),
        }),
        signal: controller.signal,
      })
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null
        updateLast((m) => ({ ...m, error: body?.message ?? '도우미에 연결하지 못했어요.' }))
        return
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.trim()) continue
          const event = JSON.parse(line) as StyleEvent
          if (event.type === 'text') updateLast((m) => ({ ...m, text: m.text + event.text }))
          else if (event.type === 'style') apply(event.summary, event.ops)
          else if (event.type === 'error') updateLast((m) => ({ ...m, error: event.message }))
        }
      }
    } catch {
      if (!controller.signal.aborted) updateLast((m) => ({ ...m, error: '연결이 끊겼어요. 다시 보내 주세요.' }))
    } finally {
      abortRef.current = null
      setStreaming(false)
    }
  }

  const overflowing = PANEL_KEYS.filter((panel) => measured.fill[panel] > 100)

  return (
    <section aria-label="스타일 도우미" className="flex min-h-0 flex-1 flex-col gap-2 p-3 lg:px-4">
      <div className="flex items-center gap-2">
        <Sparkles className="text-primary size-5" />
        <h2 className="text-base font-bold">스타일 도우미</h2>
        <span className="text-muted-foreground truncate text-base max-sm:hidden">
          여백, 글자 크기, 위치를 말로 바꿔요
        </span>
        {messages.length > 0 && !streaming && (
          <Button variant="ghost" className="ml-auto h-11 text-base" onClick={() => setMessages([])}>
            지우기
          </Button>
        )}
      </div>

      {messages.length > 0 && (
        <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto" aria-live="polite">
          {messages.map((message, index) => (
            <div
              key={index}
              className={cn(
                'flex max-w-[90%] flex-col gap-2 rounded-2xl px-3 py-2 text-base',
                message.role === 'user' ? 'bg-primary text-primary-foreground self-end' : 'bg-secondary self-start',
              )}
            >
              {message.text &&
                (message.role === 'assistant' ? (
                  <Markdown>{message.text}</Markdown>
                ) : (
                  <>
                    {message.target && (
                      <span className="flex items-center gap-1.5 text-base">
                        <MousePointerClick className="size-4" /> {message.target}
                      </span>
                    )}
                    <p className="whitespace-pre-line">{message.text}</p>
                  </>
                ))}
              {message.role === 'assistant' &&
                !message.text &&
                !message.style &&
                !message.error &&
                streaming &&
                index === messages.length - 1 && <p className="text-muted-foreground animate-pulse">고르는 중이에요</p>}
              {message.style && (
                <div className="bg-card flex flex-wrap items-center gap-2 rounded-xl px-3 py-2">
                  <span
                    className={cn(
                      'flex-1 font-semibold',
                      message.style.reverted && 'text-muted-foreground line-through',
                    )}
                  >
                    {message.style.summary}
                  </span>
                  {message.style.undo && !message.style.reverted && (
                    <Button variant="outline" className="h-11 text-base" onClick={() => revert(index)}>
                      <Undo2 /> 이 변경 되돌리기
                    </Button>
                  )}
                  {message.style.reverted && <span className="text-muted-foreground">되돌렸어요</span>}
                </div>
              )}
              {message.error && <p className="text-destructive">{message.error}</p>}
            </div>
          ))}
          {!streaming && overflowing.length > 0 && messages.some((m) => m.style && !m.style.reverted) && (
            <p className="text-destructive text-base">
              {overflowing.map((panel) => PANEL_LABELS[panel]).join(', ')} 면이 넘쳐요. 맞춰 달라고 말해 보세요.
            </p>
          )}
        </div>
      )}

      {messages.length === 0 && (
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 sm:flex-wrap lg:-mx-4 lg:px-4">
          {EXAMPLES.map((example) => (
            <Button
              key={example}
              variant="outline"
              className="h-11 shrink-0 text-base"
              onClick={() => void send(example)}
            >
              {example}
            </Button>
          ))}
        </div>
      )}

      {selected ? (
        <div className="flex items-center gap-2">
          <span className="bg-highlight text-highlight-foreground flex min-w-0 items-center gap-1.5 rounded-full py-1 pr-1 pl-3 text-base font-semibold">
            <MousePointerClick className="size-4 shrink-0" />
            <span className="truncate">{selected.label}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-highlight-foreground hover:bg-primary/10 size-11 shrink-0 rounded-full"
              aria-label="고른 블록 풀기"
              onClick={clearSelected}
            >
              <X />
            </Button>
          </span>
        </div>
      ) : (
        <p className="text-muted-foreground text-base max-sm:hidden">
          미리보기에서 블록을 누르면 그 블록을 두고 말할 수 있어요.
        </p>
      )}

      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void send(input)
        }}
      >
        <textarea
          value={input}
          rows={1}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              void send(input)
            }
          }}
          placeholder={selected ? '예: 여기 글자를 조금 키워 줘' : '예: 오후예배 순서표 줄 간격을 좁혀 줘'}
          className="bg-card border-input focus-visible:ring-ring/50 min-h-11 flex-1 resize-none rounded-xl border px-3 py-2.5 text-base outline-none focus-visible:ring-2"
          maxLength={4000}
          aria-label="스타일 도우미에게 보낼 내용"
        />
        {streaming ? (
          <Button type="button" variant="outline" className="h-11 text-base" onClick={() => abortRef.current?.abort()}>
            멈추기
          </Button>
        ) : (
          <Button type="submit" className="h-11 text-base" disabled={!input.trim()}>
            보내기
          </Button>
        )}
      </form>
    </section>
  )
}
