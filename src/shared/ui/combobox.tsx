import { useEffect, useRef, useState } from 'react'

import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  size,
  useDismiss,
  useFloating,
  useFocus,
  useInteractions,
} from '@floating-ui/react'
import { getChoseong } from 'es-hangul'
import { Check, X } from 'lucide-react'

import { cn } from '@/shared/lib'

export interface ComboboxOption {
  value: string
  label: string
  group?: string
}

interface ComboboxProps {
  options: ComboboxOption[]
  value: string | null
  onChange: (value: string | null) => void
  placeholder?: string
  className?: string
}

function isChoseongOnly(str: string): boolean {
  return /^[ㄱ-ㅎ]+$/.test(str)
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = '검색',
  className,
}: ComboboxProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange: setIsOpen,
    middleware: [
      offset(4),
      flip({ padding: 8 }),
      size({
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.min(availableHeight - 8, 320)}px`
        },
        padding: 8,
      }),
    ],
    whileElementsMounted: autoUpdate,
    placement: 'bottom-start',
  })

  const focus = useFocus(context)
  const dismiss = useDismiss(context)
  const { getReferenceProps, getFloatingProps } = useInteractions([
    focus,
    dismiss,
  ])

  useEffect(() => {
    if (!isOpen) {
      setSearch('')
    }
  }, [isOpen])

  function matchesSearch(label: string, query: string): boolean {
    if (!query) return true
    const lowerLabel = label.toLowerCase()
    const lowerQuery = query.toLowerCase()
    if (lowerLabel.includes(lowerQuery)) return true
    if (isChoseongOnly(query)) {
      const choseong = getChoseong(label)
      return choseong.includes(query)
    }
    return false
  }

  const filteredOptions = options.filter((option) =>
    matchesSearch(option.label, search)
  )

  const groupedOptions = filteredOptions.reduce(
    (acc, option) => {
      const group = option.group || ''
      if (!acc[group]) acc[group] = []
      acc[group].push(option)
      return acc
    },
    {} as Record<string, ComboboxOption[]>
  )

  function selectOption(optionValue: string) {
    onChange(optionValue)
    setIsOpen(false)
    inputRef.current?.blur()
  }

  function clearSelection(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    onChange(null)
    setSearch('')
  }

  const selectedLabel = value
    ? options.find((o) => o.value === value)?.label
    : null

  return (
    <div className={cn('relative', className)}>
      <div
        ref={refs.setReference}
        className={cn(
          'flex w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2',
          isOpen && 'ring-2 ring-amber-500'
        )}
      >
        {selectedLabel && !isOpen ? (
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-base text-amber-700">
              {selectedLabel}
              <X
                className="size-3.5 cursor-pointer hover:text-amber-900"
                onClick={clearSelection}
              />
            </span>
          </div>
        ) : (
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400"
            {...getReferenceProps()}
          />
        )}
      </div>

      {isOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={{
              ...floatingStyles,
              width: refs.reference.current?.getBoundingClientRect().width,
            }}
            className="z-100 flex flex-col overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg"
            {...getFloatingProps()}
          >
            <div className="min-h-0 flex-1 overflow-y-auto p-1">
              {Object.entries(groupedOptions).map(([group, groupOptions]) => (
                <div key={group}>
                  {group && (
                    <div className="px-3 py-1.5 text-base font-medium text-slate-400">
                      {group}
                    </div>
                  )}
                  {groupOptions.map((option) => {
                    const isSelected = value === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => selectOption(option.value)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded px-3 py-2 text-left text-base transition-colors',
                          isSelected
                            ? 'bg-amber-50 text-amber-700'
                            : 'hover:bg-slate-50'
                        )}
                      >
                        <div
                          className={cn(
                            'flex size-4 shrink-0 items-center justify-center rounded-full border',
                            isSelected
                              ? 'border-amber-500 bg-amber-500'
                              : 'border-slate-300'
                          )}
                        >
                          {isSelected && (
                            <Check
                              className="size-3 text-white"
                              strokeWidth={3}
                            />
                          )}
                        </div>
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              ))}
              {filteredOptions.length === 0 && (
                <div className="px-3 py-4 text-center text-base text-slate-400">
                  검색 결과가 없습니다
                </div>
              )}
            </div>
          </div>
        </FloatingPortal>
      )}
    </div>
  )
}
