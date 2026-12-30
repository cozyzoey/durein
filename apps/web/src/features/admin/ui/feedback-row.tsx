import { useBlocker } from '@tanstack/react-router'
import { type FocusEvent, useState } from 'react'

import { activeHref, NAV_ITEMS } from '@/shared/config/nav'
import { useAutosaveText } from '@/shared/lib/use-autosave-text'
import type { Change, SaveChange, SaveState } from '@/shared/lib/use-row-saves'
import { useSeenValue } from '@/shared/lib/use-seen-value'
import { RowStatus } from '@/shared/ui/row-status'
import { formatDateTime } from '@durein/platform/dates'
import { toFormData } from '@durein/platform/form-data'
import { Button } from '@durein/ui/button'
import { Textarea } from '@durein/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@durein/ui/toggle-group'

import { updateFeedback } from '../api/actions'
import { type Feedback, joinTags, splitTags, STATUS_LABELS } from '../model/feedback'

const UNSURE = '의견이 저장됐는지 확인하지 못했어요. 새로고침해 확인해 주세요.'
const TITLE_LENGTH = 12

function pageName(url: string | null) {
  if (!url) return null
  if (url === '/me') return '내 정보'
  const href = activeHref(NAV_ITEMS, url)
  return NAV_ITEMS.find((item) => item.href === href)?.label ?? url
}

function shorten(content: string) {
  const line = content.trim().replace(/\s+/g, ' ')
  return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH)}…` : line
}

function showWhole({ currentTarget }: FocusEvent<HTMLElement>) {
  currentTarget.scrollIntoView({ block: 'nearest' })
}

export function FeedbackRow({ item, state, onSave }: { item: Feedback; state?: SaveState; onSave: SaveChange }) {
  const [picked, setPicked] = useState<string | null>(null)
  const title = shorten(item.content)
  const tags = joinTags(item.tags)
  const note = (item.admin_note ?? '').replaceAll('\r\n', '\n')
  const send = useSeenValue()

  function change(field: 'status' | 'tags' | 'note', cell: string, seen: string, value: string, done: string): Change {
    return {
      key: field,
      cell,
      save: () => updateFeedback({ data: toFormData({ id: item.id, field, seen, value }) }),
      done: `‘${title}’ ${done}`,
      unsure: UNSURE,
    }
  }

  function saveText(field: 'tags' | 'note', cell: string, shown: string, value: string) {
    return send(field, shown, value, (seen) =>
      onSave({
        ...change(field, cell, seen, value, `${cell}를 저장했어요`),
        undo: change(field, cell, value, seen, `${cell}를 되돌렸어요`),
      }),
    )
  }

  async function saveStatus(value: string) {
    if (!value) return
    setPicked(value)
    await send('status', item.status, value, (seen) =>
      onSave({
        ...change('status', '상태', seen, value, `상태를 바꿨어요: ${STATUS_LABELS[value]}`),
        undo: change('status', '상태', value, seen, `상태를 되돌렸어요: ${STATUS_LABELS[seen]}`),
      }),
    )
    setPicked((current) => (current === value ? null : current))
  }

  const noteField = useAutosaveText(note, (next) => saveText('note', '메모', note, next))
  const tagsField = useAutosaveText(tags, (next) => saveText('tags', '태그', tags, joinTags(splitTags(next))))
  const unsaved = noteField.dirty ? '메모' : tagsField.dirty ? '태그' : null
  const shownState = unsaved && (!state || state.step === 'saved') ? { cell: unsaved, step: 'editing' as const } : state
  const refused = [
    { label: '메모', saved: note, field: noteField },
    { label: '태그', saved: tags, field: tagsField },
  ].filter(({ field }) => field.refused)

  useBlocker({
    disabled: refused.length === 0,
    enableBeforeUnload: false,
    shouldBlockFn: () => !window.confirm(`저장하지 못한 ${refused[0].label}가 있어요. 버리고 나갈까요?`),
  })

  return (
    <li className="grid gap-x-8 gap-y-2 border-b py-3 lg:grid-cols-[minmax(0,1fr)_27rem]">
      <div className="min-w-0">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
          <p className="text-muted-foreground text-base">
            {[formatDateTime(item.created_at), pageName(item.page_url), item.user_id ? '로그인 사용자' : '익명']
              .filter(Boolean)
              .join(' · ')}
          </p>
          <RowStatus state={shownState} className="ml-auto" />
        </div>
        <p className="text-base [overflow-wrap:anywhere] whitespace-pre-wrap">{item.content}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={`${title} 상태`}
          value={picked ?? item.status}
          onValueChange={(value) => void saveStatus(value)}
          className="grid w-full grid-cols-2 min-[18rem]:grid-cols-3 min-[23rem]:flex"
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="data-[state=on]:bg-highlight data-[state=on]:text-highlight-foreground h-11 flex-auto px-0 text-base data-[state=on]:font-bold"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="grid gap-2 min-[23rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Textarea
            value={noteField.draft}
            onChange={(event) => noteField.setDraft(event.target.value)}
            onFocus={showWhole}
            onBlur={() => void noteField.commit()}
            placeholder="메모"
            aria-label="메모"
            rows={1}
            className="min-h-11 resize-none text-base md:text-base"
          />
          <Textarea
            value={tagsField.draft}
            onChange={(event) => tagsField.setDraft(event.target.value.replaceAll('\n', ''))}
            onFocus={showWhole}
            onBlur={() => void tagsField.commit()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur()
            }}
            placeholder="태그"
            aria-label="태그"
            rows={1}
            className="min-h-11 resize-none text-base md:text-base"
          />
        </div>
        {refused.map(({ label, saved, field }) => (
          <div key={label} role="group" aria-label={`저장하지 못한 ${label}`} className="flex flex-col gap-2">
            <p className="text-base [overflow-wrap:anywhere] whitespace-pre-wrap">
              지금 저장된 {label}: {saved || '없음'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 text-base"
                onClick={() => void field.commit({ again: true })}
              >
                {label} 다시 저장
              </Button>
              <Button type="button" variant="ghost" className="h-11 text-base" onClick={() => field.reset()}>
                내가 쓴 {label} 버리기
              </Button>
            </div>
          </div>
        ))}
      </div>
    </li>
  )
}
