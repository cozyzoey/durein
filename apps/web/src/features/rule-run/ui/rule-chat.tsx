import { useEffect, useRef, useState } from 'react'

import type { BoardId } from '@/entities/duty/model/types'
import { cn } from '@durein/ui/lib/utils'
import { Button } from '@durein/ui/button'
import { Markdown } from '@durein/ui/markdown'
import { Textarea } from '@durein/ui/textarea'

import type { AssistEvent } from '../api/assist.server'
import type { ChangeSet } from '../model/changes'
import { ChangesCard, changeLines } from './changes-card'

export type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
  changes?: ChangeSet
  applied?: boolean
  error?: string
}

const EXAMPLES = [
  '규칙 문서에 무엇을 적으면 돼?',
  '다음 주 반주를 다음다음 주 반주와 바꿔 줘',
  '다음 달 반주는 누구야?',
]

function historyText(message: ChatMessage) {
  if (message.changes) {
    return `${message.text}\n\n[제안한 변경, ${message.applied ? '사용자가 적용함' : '아직 적용 안 함'}]\n${changeLines(message.changes).join('\n')}`
  }
  return message.text
}

export function RuleChat({
  boardId,
  inSheet = false,
  initialMessages = [],
  onMessagesChange,
}: {
  boardId: BoardId
  inSheet?: boolean
  initialMessages?: ChatMessage[]
  onMessagesChange?: (messages: ChatMessage[]) => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    if (!streaming) onMessagesChange?.(messages.slice(-30))
  }, [messages, streaming, onMessagesChange])

  function updateLast(update: (message: ChatMessage) => ChatMessage) {
    setMessages((prev) => [...prev.slice(0, -1), update(prev[prev.length - 1])])
  }

  async function send(text: string) {
    const question = text.trim()
    if (!question || streaming) return
    const history = [...messages.filter((m) => m.text || m.changes), { role: 'user' as const, text: question }]
    setMessages([...messages, { role: 'user', text: question }, { role: 'assistant', text: '' }])
    setInput('')
    setStreaming(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const response = await fetch('/api/rule-assist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          boardId,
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
          const event = JSON.parse(line) as AssistEvent
          if (event.type === 'text') updateLast((m) => ({ ...m, text: m.text + event.text }))
          else if (event.type === 'changes') updateLast((m) => ({ ...m, changes: event.changes }))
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

  return (
    <section className={cn('flex flex-col gap-3', inSheet ? 'min-h-0 flex-1 p-4' : 'rounded-lg border p-4')}>
      {!inSheet && <h2 className="text-lg font-semibold">도우미</h2>}
      <p className="text-muted-foreground text-base">
        배정을 묻거나 칸, 후보, 공개, 역할을 말로 고칠 수 있어요. 바뀌는 내용을 먼저 보여 주고, 적용을 눌러야 반영돼요.
        이름은 가려서 보내요.
      </p>

      {messages.length > 0 && (
        <div
          ref={listRef}
          className={cn('flex flex-col gap-3 overflow-y-auto', inSheet ? 'min-h-0 flex-1' : 'max-h-[60vh]')}
          aria-live="polite"
        >
          {messages.map((message, index) => (
            <div
              key={index}
              className={cn(
                'flex max-w-[90%] flex-col gap-2 rounded-lg px-3 py-2 text-base',
                message.role === 'user' ? 'bg-primary text-primary-foreground self-end' : 'bg-secondary self-start',
              )}
            >
              {message.text &&
                (message.role === 'assistant' ? (
                  <Markdown>{message.text}</Markdown>
                ) : (
                  <p className="whitespace-pre-line">{message.text}</p>
                ))}
              {message.role === 'assistant' &&
                !message.text &&
                !message.error &&
                streaming &&
                index === messages.length - 1 && (
                  <p className="text-muted-foreground animate-pulse">생각하는 중이에요</p>
                )}
              {message.changes && (
                <ChangesCard
                  boardId={boardId}
                  changes={message.changes}
                  applied={!!message.applied}
                  disabled={streaming}
                  onApplied={() =>
                    setMessages((prev) => prev.map((m, i) => (i === index ? { ...m, applied: true } : m)))
                  }
                />
              )}
              {message.error && <p className="text-destructive">{message.error}</p>}
            </div>
          ))}
        </div>
      )}

      {messages.length > 0 && !streaming && (
        <Button variant="ghost" className="h-11 self-start text-base" onClick={() => setMessages([])}>
          대화 지우기
        </Button>
      )}

      {messages.length === 0 && (
        <div className={cn('flex flex-wrap gap-2', inSheet && 'mt-auto')}>
          {EXAMPLES.map((example) => (
            <Button key={example} variant="outline" className="h-11 text-base" onClick={() => send(example)}>
              {example}
            </Button>
          ))}
        </div>
      )}

      <form
        className="flex flex-col gap-2 md:flex-row md:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send(input)
            }
          }}
          placeholder="예: 다음 주 반주를 다음다음 주 반주와 바꿔 줘"
          className="min-h-11 flex-1 text-base"
          maxLength={4000}
          aria-label="도우미에게 보낼 내용"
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
