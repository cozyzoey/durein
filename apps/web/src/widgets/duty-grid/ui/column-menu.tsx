import type { FocusEvent, ReactNode } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@durein/ui/dropdown-menu'

function showWhenFocusedByKeyboard({ currentTarget }: FocusEvent<HTMLElement>) {
  if (currentTarget.matches(':focus-visible')) currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export function ColumnMenu({
  header,
  draft,
  onStatus,
  onLabel,
  onHide,
}: {
  header: ReactNode
  draft: boolean
  onStatus: (status: 'draft' | 'published') => void
  onLabel: () => void
  onHide: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="hover:bg-accent w-full scroll-mb-28 scroll-ml-50 rounded px-1 py-0.5"
        onFocus={showWhenFocusedByKeyboard}
      >
        {header}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="[&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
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
