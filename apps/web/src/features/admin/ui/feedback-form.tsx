import { useHydrated } from '@tanstack/react-router'
import { type FormEvent, useState, useTransition } from 'react'

import { notify } from '@durein/platform/notify'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { Textarea } from '@durein/ui/textarea'

import { updateFeedback } from '../api/actions'
import { STATUS_LABELS } from '../model/feedback-status'

export function FeedbackForm({
  id,
  status,
  tags,
  note,
}: {
  id: string
  status: string
  tags: string[]
  note: string | null
}) {
  const save = useFormAction(updateFeedback)
  const [pending, start] = useTransition()
  const ready = useHydrated()
  const [picked, setPicked] = useState(status)
  const [saved, setSaved] = useState(status)
  if (saved !== status) {
    setSaved(status)
    setPicked(status)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    start(async () => {
      try {
        const result = await save(data)
        void notify(result.ok ? 'success' : 'error', result.message)
      } catch {
        void notify('error', '의견을 저장하지 못했어요.')
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-2">
      <fieldset disabled={!ready} className="contents">
        <input type="hidden" name="id" value={id} />
        <div className="flex flex-wrap gap-2">
          <select
            name="status"
            value={picked}
            onChange={(e) => setPicked(e.target.value)}
            className="bg-background h-11 rounded-md border px-2 text-base"
            aria-label="상태"
            disabled={pending}
          >
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <Input
            name="tags"
            defaultValue={tags.join(', ')}
            placeholder="태그 (쉼표로 구분)"
            className="h-11 flex-1 text-base"
            aria-label="태그"
          />
        </div>
        <Textarea
          name="admin_note"
          defaultValue={note ?? ''}
          placeholder="관리자 메모"
          className="text-base"
          rows={2}
        />
        <Button type="submit" variant="outline" className="h-11 self-start text-base" pending={pending}>
          저장
        </Button>
      </fieldset>
    </form>
  )
}
