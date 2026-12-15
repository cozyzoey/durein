'use client'

import type { ReactNode } from 'react'

import { BLOCK_TYPE_DESCRIPTIONS, BLOCK_TYPE_LABELS, type BlockType } from '@/entities/bulletin/model/types'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'

const ORDER: BlockType[] = ['text', 'order', 'scripture', 'roster', 'news', 'header', 'schedule', 'cover']

export function AddBlockMenu({ trigger, onPick }: { trigger: ReactNode; onPick: (type: BlockType) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {ORDER.map((type) => (
          <DropdownMenuItem key={type} onSelect={() => onPick(type)} className="flex flex-col items-start gap-0 py-2">
            <span className="text-base font-semibold">{BLOCK_TYPE_LABELS[type]}</span>
            <span className="text-sm text-muted-foreground">{BLOCK_TYPE_DESCRIPTIONS[type]}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
