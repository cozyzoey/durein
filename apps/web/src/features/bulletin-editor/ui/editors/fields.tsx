import { MoreVertical, Plus, X } from 'lucide-react'
import { type CSSProperties, type ReactNode, useId, useRef } from 'react'

import { cn } from '@durein/ui/lib/utils'
import { Button } from '@durein/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@durein/ui/dropdown-menu'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'
import { Textarea } from '@durein/ui/textarea'

import { arrayMove } from '@dnd-kit/sortable'

import { insertItem, moveItem, removeItem } from '../../model/list'
import { DragHandle, SortableList, sortableStyle, useSortableItem } from '../sortable'

export const FIELD =
  'h-11 rounded-[8px] border-neutral-300 bg-white shadow-none hover:border-neutral-400 focus-visible:border-primary px-3 text-base md:text-base'

export const AREA =
  'min-h-11 rounded-[8px] border-neutral-300 bg-white px-3 py-2.5 text-base leading-relaxed shadow-none hover:border-neutral-400 focus-visible:border-primary md:text-base'

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id} className="text-base font-semibold text-neutral-700">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={FIELD}
      />
    </div>
  )
}

export function AreaField({
  label,
  value,
  onChange,
  rows = 3,
  placeholder,
  onPaste,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  onPaste?: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id} className="text-base font-semibold text-neutral-700">
        {label}
      </Label>
      <Textarea
        id={id}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onPaste={onPaste}
        onChange={(e) => onChange(e.target.value)}
        className={AREA}
      />
    </div>
  )
}

export type RowColumn<T> = {
  key: keyof T & string
  label: string
  track: string
  narrow: string
  placeholder?: string
  kind?: 'text' | 'area' | 'toggle'
  strong?: boolean
}

const WIDE_RESET = '@xl:[grid-column:auto] @xl:[grid-row:auto]'

export function RowList<T extends { id: string }>({
  rows,
  onChange,
  columns,
  make,
  addLabel,
  narrowTracks = 'minmax(0,1fr) minmax(0,1fr) 5.5rem',
}: {
  rows: T[]
  onChange: (rows: T[]) => void
  columns: RowColumn<T>[]
  make: () => T
  addLabel: string
  narrowTracks?: string
}) {
  const style = {
    '--wide': [...columns.map((c) => c.track), '5.5rem'].join(' '),
    '--narrow': narrowTracks,
  } as CSSProperties
  const grid = 'grid gap-x-2 gap-y-2 [grid-template-columns:var(--narrow)] @xl:[grid-template-columns:var(--wide)]'

  const listRef = useRef<HTMLDivElement>(null)

  function add(index: number) {
    onChange(insertItem(rows, index, make()))
    requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>(`[data-row-index="${index}"] :is(input, textarea)`)?.focus()
    })
  }

  return (
    <div ref={listRef} className="@container flex flex-col gap-3" style={style}>
      <div className="flex gap-1 @max-xl:hidden" aria-hidden>
        <div className={cn(grid, 'flex-1')}>
          {columns.map((column) => (
            <span key={column.key} className="text-muted-foreground text-base font-semibold">
              {column.kind === 'toggle' ? '' : column.label}
            </span>
          ))}
        </div>
        <span className="w-11 shrink-0" />
      </div>
      <SortableList ids={rows.map((row) => row.id)} onMove={(from, to) => onChange(arrayMove(rows, from, to))}>
        {rows.map((row, index) => (
          <SortableRow key={row.id} id={row.id} index={index} label={`${index + 1}번째 줄`}>
            <div className={cn(grid, 'min-w-0 flex-1 items-start')}>
              {columns.map((column) => (
                <div key={column.key} className={cn(column.narrow, WIDE_RESET)}>
                  <RowCell
                    column={column}
                    value={row[column.key]}
                    onChange={(value) =>
                      onChange(rows.map((r, i) => (i === index ? { ...r, [column.key]: value } : r)))
                    }
                    onEnter={() => add(index + 1)}
                  />
                </div>
              ))}
              <div className={cn('col-start-3 row-start-1 flex', WIDE_RESET)}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 size-11"
                  aria-label={`${index + 1}번째 줄 지우기`}
                  onClick={() => onChange(removeItem(rows, index))}
                >
                  <X />
                </Button>
                <RowMenu
                  canUp={index > 0}
                  canDown={index < rows.length - 1}
                  onUp={() => onChange(moveItem(rows, index, -1))}
                  onDown={() => onChange(moveItem(rows, index, 1))}
                  onInsert={() => add(index + 1)}
                />
              </div>
            </div>
          </SortableRow>
        ))}
      </SortableList>
      <AddButton onClick={() => add(rows.length)}>{addLabel}</AddButton>
    </div>
  )
}

function SortableRow({
  id,
  index,
  label,
  children,
}: {
  id: string
  index: number
  label: string
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortableItem(id)
  return (
    <div
      ref={setNodeRef}
      style={sortableStyle(transform, transition)}
      data-row-index={index}
      className={cn(
        'relative flex items-start gap-1 @max-xl:border-b @max-xl:border-neutral-100 @max-xl:pb-4 @max-xl:last-of-type:border-b-0',
        isDragging && 'bg-background z-10 shadow-lg',
      )}
    >
      {children}
      <DragHandle ref={setActivatorNodeRef} label={label} {...attributes} {...listeners} />
    </div>
  )
}

function RowCell<T>({
  column,
  value,
  onChange,
  onEnter,
}: {
  column: RowColumn<T>
  value: unknown
  onChange: (value: string | boolean) => void
  onEnter: () => void
}) {
  if (column.kind === 'toggle') {
    const on = value === true
    return (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => onChange(!on)}
        className={cn(
          'h-11 w-full rounded-[8px] border text-base font-semibold transition-colors',
          on
            ? 'bg-primary text-primary-foreground border-primary'
            : 'text-muted-foreground border-neutral-300 bg-white hover:border-neutral-400',
        )}
      >
        {column.label}
      </button>
    )
  }
  if (column.kind === 'area') {
    const text = String(value ?? '')
    return (
      <Textarea
        value={text}
        rows={Math.max(1, text.split('\n').length)}
        placeholder={column.placeholder ?? column.label}
        aria-label={column.label}
        onChange={(e) => onChange(e.target.value)}
        className={AREA}
      />
    )
  }
  return (
    <Input
      value={String(value ?? '')}
      placeholder={column.placeholder ?? column.label}
      aria-label={column.label}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault()
          onEnter()
        }
      }}
      className={cn(FIELD, column.strong && 'font-semibold')}
    />
  )
}

function RowMenu({
  canUp,
  canDown,
  onUp,
  onDown,
  onInsert,
}: {
  canUp: boolean
  canDown: boolean
  onUp: () => void
  onDown: () => void
  onInsert: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="줄 메뉴">
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
        <DropdownMenuItem disabled={!canUp} onSelect={onUp}>
          위로 옮기기
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!canDown} onSelect={onDown}>
          아래로 옮기기
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onInsert}>아래에 줄 넣기</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="text-primary hover:text-primary -ml-3 h-11 self-start px-3 text-base font-semibold"
      onClick={onClick}
    >
      <Plus /> {children}
    </Button>
  )
}
