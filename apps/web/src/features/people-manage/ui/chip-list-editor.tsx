import { X } from 'lucide-react'
import { type ReactNode, useState, useTransition } from 'react'

import { notify } from '@durein/platform/notify'
import { Button } from '@durein/ui/button'
import { EntityPicker, type PickerOption } from '@durein/ui/entity-picker'

type Result = { ok: boolean; message: string } | null | undefined

export function ChipListEditor<T extends PickerOption>({
  items,
  options,
  empty,
  addLabel,
  pickerLabel,
  placeholder,
  onAdd,
  onRemove,
}: {
  items: { id: string; label: ReactNode; removeLabel: string }[]
  options: T[]
  empty: string
  addLabel: string
  pickerLabel: string
  placeholder: string
  onAdd: (option: T) => Promise<Result>
  onRemove: (id: string) => Promise<unknown>
}) {
  const [pending, start] = useTransition()
  const [adding, setAdding] = useState(false)

  function run(task: () => Promise<unknown>) {
    start(async () => {
      const result = (await task()) as Result
      if (result && !result.ok) void notify('error', result.message)
    })
  }

  return (
    <div className="flex flex-col gap-2 py-1">
      <ul className="flex flex-wrap items-center gap-1.5">
        {items.map((item) => (
          <li key={item.id} className="bg-muted flex h-9 items-center gap-1 rounded-full pl-3 text-base">
            {item.label}
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground size-9 rounded-full"
              aria-label={item.removeLabel}
              disabled={pending}
              onClick={() => run(() => onRemove(item.id))}
            >
              <X />
            </Button>
          </li>
        ))}
        {items.length === 0 && !adding && <li className="text-muted-foreground px-1 text-base">{empty}</li>}
        <li>
          <Button
            variant="ghost"
            className="text-muted-foreground h-9 text-base"
            onClick={() => setAdding((open) => !open)}
          >
            {adding ? '닫기' : addLabel}
          </Button>
        </li>
      </ul>
      {adding && (
        <EntityPicker
          options={options}
          label={pickerLabel}
          placeholder={placeholder}
          disabled={pending}
          onPick={(option) => {
            run(() => onAdd(option))
            setAdding(false)
          }}
        />
      )}
    </div>
  )
}
