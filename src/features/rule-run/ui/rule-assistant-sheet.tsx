import { type ReactNode, useState } from 'react'
import { useRouter } from '@tanstack/react-router'

import { BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

import { type Adoption, type ChatMessage, RuleChat } from './rule-chat'

export type RuleDraftState = { ruleDraft?: Adoption }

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
  const router = useRouter()
  const [initial, setInitial] = useState<ChatMessage[] | null>(null)

  function adopt(adoption: Adoption) {
    sessionStorage.removeItem(chatKey(board))
    void router.navigate({
      href: `/roster/${board}/edit?panel=rules`,
      state: (prev) => ({ ...prev, ruleDraft: adoption }) as typeof prev,
    })
  }

  return (
    <Sheet onOpenChange={(open) => setInitial(open ? readChat(board) : null)}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-lg" aria-describedby={undefined}>
        <SheetHeader className="border-b">
          <SheetTitle className="text-lg md:text-[22px] md:font-extrabold">{BOARD_LABELS[board]} 도우미</SheetTitle>
        </SheetHeader>
        {initial && (
          <RuleChat
            boardId={board}
            spec={null}
            onAdopt={adopt}
            adoptLabel="배정 규칙에서 미리 보기"
            inSheet
            initialMessages={initial}
            onMessagesChange={(messages) => sessionStorage.setItem(chatKey(board), JSON.stringify(messages))}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
