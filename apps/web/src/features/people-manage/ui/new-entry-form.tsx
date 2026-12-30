import { type FormEvent, type ReactNode, useRef, useState } from 'react'

import type { SaveState } from '@/shared/lib/use-row-saves'
import { RowStatus } from '@/shared/ui/row-status'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'

export function NewEntryForm({
  label,
  submit,
  autoFocus,
  describeSame,
  onAdd,
  state,
  children,
}: {
  label: string
  submit: string
  autoFocus?: boolean
  describeSame: (name: string) => string | null
  onAdd: (data: FormData) => Promise<boolean>
  state?: SaveState
  children?: ReactNode
}) {
  const [name, setName] = useState('')
  const [askedName, setAskedName] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const same = askedName !== null && askedName === name.trim() ? describeSame(askedName) : null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const wanted = name.trim()
    if (pending || !wanted) return
    if (askedName !== wanted && describeSame(wanted) !== null) return setAskedName(wanted)
    const data = new FormData(event.currentTarget)
    setPending(true)
    const ok = await onAdd(data)
    setPending(false)
    if (!ok) return
    setName((current) => (current.trim() === wanted ? '' : current))
    setAskedName(null)
    input.current?.focus()
  }

  return (
    <form onSubmit={handleSubmit} aria-label={submit} className="flex flex-wrap items-center gap-2">
      <Input
        ref={input}
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={label}
        aria-label={label}
        required
        pattern=".*\S.*"
        maxLength={30}
        autoFocus={autoFocus}
        className="h-11 w-full min-w-0 text-base sm:w-56 md:text-base"
      />
      {children}
      <Button type="submit" className="h-11 text-base max-sm:ml-auto" pending={pending}>
        {same === null ? submit : '한 번 더 추가'}
      </Button>
      <RowStatus state={state} className="justify-start empty:hidden" />
      {same !== null && (
        <p role="alert" className="w-full text-base font-semibold break-keep">
          {same}
        </p>
      )}
    </form>
  )
}
