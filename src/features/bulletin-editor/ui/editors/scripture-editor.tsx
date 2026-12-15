'use client'

import { Plus, Trash2 } from 'lucide-react'

import { newId } from '@/entities/bulletin/model/ids'
import type { Passage, ScriptureBlock } from '@/entities/bulletin/model/types'
import { splitVerses } from '@/entities/bulletin/model/verses'
import { Button } from '@/shared/ui/button'

import { removeItem, replaceItem } from '../../model/list'
import { AreaField, TextField } from './fields'

export function ScriptureEditor({ block, onChange }: { block: ScriptureBlock; onChange: (b: ScriptureBlock) => void }) {
  const passages = block.passages

  function patch(index: number, value: Partial<Passage>) {
    onChange({ ...block, passages: replaceItem(passages, index, { ...passages[index], ...value }) })
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base text-muted-foreground">
        본문을 붙여넣으면 절 번호마다 줄을 나눠요. 저작권 허락 전이라 자동 채우기는 꺼 두었어요.
      </p>
      {passages.map((passage, i) => (
        <div key={passage.id} className="flex flex-col gap-3 rounded-md border p-3">
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              label="본문 제목"
              value={passage.label}
              placeholder="예: 누가복음 2장"
              onChange={(v) => patch(i, { label: v })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 text-destructive"
              aria-label="본문 삭제"
              onClick={() => onChange({ ...block, passages: removeItem(passages, i) })}
            >
              <Trash2 />
            </Button>
          </div>
          <AreaField
            label="본문"
            value={passage.verses}
            rows={6}
            placeholder={'8 그 지역에 목자들이 밤에 밖에서...\n9 주의 사자가 곁에 서고...'}
            onChange={(v) => patch(i, { verses: v })}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text')
              const target = e.currentTarget
              if (target.selectionStart === 0 && target.selectionEnd === target.value.length) {
                e.preventDefault()
                patch(i, { verses: splitVerses(pasted) })
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-11 self-start text-base"
            onClick={() => patch(i, { verses: splitVerses(passage.verses) })}
          >
            절 번호로 줄 나누기
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-11 self-start text-base"
        onClick={() => onChange({ ...block, passages: [...passages, { id: newId(), label: '', verses: '' }] })}
      >
        <Plus /> 본문 추가
      </Button>
    </div>
  )
}
