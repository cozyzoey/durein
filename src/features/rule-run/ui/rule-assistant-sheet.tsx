import { type ReactNode, useRef, useState } from 'react'

import { BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

import { type ChatMessage, RuleChat } from './rule-chat'

function chatKey(board: BoardId) {
  return `rule-chat:${board}`
}

function readChat(board: BoardId): ChatMessage[] {
  try {
    return JSON.parse(sessionStorage.getItem(chatKey(board)) ?? '[]') as ChatMessage[]
  } catch {
    return []
  }
}

export function RuleAssistantSheet({ board, trigger }: { board: BoardId; trigger: ReactNode }) {
  const [initial, setInitial] = useState<ChatMessage[] | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  function returnToTop(event: Event) {
    event.preventDefault()
    triggerRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }

  return (
    <Sheet onOpenChange={(open) => setInitial(open ? readChat(board) : null)}>
      <SheetTrigger ref={triggerRef} asChild>
        {trigger}
      </SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-lg" aria-describedby={undefined} onCloseAutoFocus={returnToTop}>
        <SheetHeader className="border-b">
          <SheetTitle className="text-lg md:text-[22px] md:font-extrabold">{BOARD_LABELS[board]} 도우미</SheetTitle>
        </SheetHeader>
        {initial && (
          <RuleChat
            boardId={board}
            inSheet
            initialMessages={initial}
            onMessagesChange={(messages) => sessionStorage.setItem(chatKey(board), JSON.stringify(messages))}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
