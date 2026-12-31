import type { ReactNode } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@durein/ui/dropdown-menu'
import { shortDateWithDay } from '@durein/platform/dates'
import { cn } from '@durein/ui/lib/utils'

import { FOCUS_MARGIN, showWhenFocusedByKeyboard } from './keyboard-focus'

export function ColumnMenu({
  date,
  header,
  draft,
  onStatus,
  onLabel,
  onHide,
}: {
  date: string
  header: ReactNode
  draft: boolean
  onStatus: (status: 'draft' | 'published') => void
  onLabel: () => void
  onHide: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn('hover:bg-background w-full rounded px-1 py-0.5', FOCUS_MARGIN)}
        onFocus={showWhenFocusedByKeyboard}
      >
        {header}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="[&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
        <DropdownMenuLabel className="text-base font-semibold">{shortDateWithDay(date)}</DropdownMenuLabel>
        {draft ? (
          <DropdownMenuItem onSelect={() => onStatus('published')}>이 주 공개</DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onStatus('draft')}>공개 취소</DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onLabel}>이름 붙이기</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onHide}>이 열 숨기기</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
