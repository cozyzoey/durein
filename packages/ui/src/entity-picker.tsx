import { type ReactNode, useMemo, useState } from 'react'

import { Button } from './button'
import { Input } from './input'

export type PickerOption = { key: string; name: string; hint?: string }

const LIMIT = 8

export function EntityPicker<T extends PickerOption>({
  options,
  onPick,
  onPickText,
  placeholder,
  emptyHint,
  disabled,
  label,
  autoFocus,
}: {
  options: T[]
  onPick: (option: T) => void | Promise<boolean>
  onPickText?: (text: string) => void
  placeholder: string
  emptyHint?: ReactNode
  disabled?: boolean
  label: string
  autoFocus?: boolean
}) {
  const [query, setQuery] = useState('')
  const term = query.trim()
  const matches = useMemo(
    () => (term ? options.filter((o) => o.name.includes(term)).slice(0, LIMIT) : []),
    [options, term],
  )

  async function pick(option: T) {
    const picked = onPick(option)
    if (!picked || (await picked)) setQuery('')
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className="h-11 max-w-sm text-base md:text-base"
        aria-label={label}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      {term && (
        <div className="flex flex-wrap gap-2">
          {matches.map((option) => (
            <Button
              key={option.key}
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full shrink flex-wrap justify-start gap-y-0 py-1.5 text-left text-base whitespace-normal"
              disabled={disabled}
              onClick={() => void pick(option)}
            >
              {option.name}
              {option.hint && <span className="text-muted-foreground">{option.hint}</span>}
            </Button>
          ))}
          {matches.length === 0 && (
            <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-base">
              <span>찾는 이름이 없어요.</span>
              {emptyHint}
              {onPickText && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 text-base"
                  disabled={disabled}
                  onClick={() => {
                    onPickText(term)
                    setQuery('')
                  }}
                >
                  &lsquo;{term}&rsquo; 문구로 넣기
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
