import { useEffect, useRef, useState } from 'react'

import {
  autoUpdate,
  FloatingPortal,
  offset,
  size,
  useDismiss,
  useFloating,
  useFocus,
  useInteractions,
} from '@floating-ui/react'
import { getChoseong } from 'es-hangul'
import { X } from 'lucide-react'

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
      offset(8),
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
          'flex h-11 w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3',
          isOpen
            ? 'ring-2 ring-amber-500'
            : 'focus-within:ring-0 focus-within:outline-none'
        )}
      >
        {selectedLabel && !isOpen ? (
          <div className="flex min-w-0 flex-1 items-center justify-between">
            <span
              className="flex-1 cursor-pointer text-base"
              onClick={() => setIsOpen(true)}
            >
              {selectedLabel}
            </span>
            <X
              className="size-4 shrink-0 cursor-pointer text-slate-400 hover:text-slate-600"
              onClick={clearSelection}
            />
          </div>
        ) : (
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent text-base ring-0 placeholder:text-slate-400 focus-within:outline-none focus:outline-none"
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
            <div
              className="min-h-0 flex-1 overflow-y-auto p-1"
              onWheel={(e) => e.stopPropagation()}
            >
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
                          'w-full rounded px-3 py-2 text-left text-base transition-colors',
                          isSelected
                            ? 'bg-amber-100 text-amber-700'
                            : 'hover:bg-slate-50'
                        )}
                      >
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
