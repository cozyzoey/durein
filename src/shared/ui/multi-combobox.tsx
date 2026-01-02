import { useEffect, useState } from 'react'

import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
} from '@floating-ui/react'
import { getChoseong } from 'es-hangul'
import { Check, ChevronDown, X } from 'lucide-react'

import { cn } from '@/shared/lib'

export interface ComboboxOption {
  value: string
  label: string
  group?: string
}

interface MultiComboboxProps {
  options: ComboboxOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  searchPlaceholder?: string
  className?: string
}

function isChoseongOnly(str: string): boolean {
  return /^[ㄱ-ㅎ]+$/.test(str)
}

export function MultiCombobox({
  options,
  value,
  onChange,
  placeholder = '선택',
  searchPlaceholder = '검색',
  className,
}: MultiComboboxProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')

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

  const click = useClick(context)
  const dismiss = useDismiss(context)
  const { getReferenceProps, getFloatingProps } = useInteractions([
    click,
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

  function toggleOption(optionValue: string) {
    if (value.includes(optionValue)) {
      onChange(value.filter((v) => v !== optionValue))
    } else {
      onChange([...value, optionValue])
    }
  }

  function removeOption(optionValue: string, e: React.MouseEvent) {
    e.stopPropagation()
    onChange(value.filter((v) => v !== optionValue))
  }

  const selectedLabels = value
    .map((v) => options.find((o) => o.value === v)?.label)
    .filter(Boolean)

  return (
    <div className={cn('relative', className)}>
      <button
        ref={refs.setReference}
        type="button"
        className={cn(
          'flex w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left',
          isOpen && 'ring-2 ring-amber-500'
        )}
        {...getReferenceProps()}
      >
        <div className="flex min-w-0 flex-1 flex-wrap gap-1">
          {selectedLabels.length > 0 ? (
            selectedLabels.map((label, idx) => (
              <span
                key={value[idx]}
                className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-base text-amber-700"
              >
                {label}
                <X
                  className="size-3.5 cursor-pointer hover:text-amber-900"
                  onClick={(e) => removeOption(value[idx], e)}
                />
              </span>
            ))
          ) : (
            <span className="text-base text-slate-400">{placeholder}</span>
          )}
        </div>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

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
            <div className="shrink-0 border-b border-slate-100 p-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded border border-slate-200 px-3 py-2 text-base focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1">
              {Object.entries(groupedOptions).map(([group, groupOptions]) => (
                <div key={group}>
                  {group && (
                    <div className="px-3 py-1.5 text-base font-medium text-slate-400">
                      {group}
                    </div>
                  )}
                  {groupOptions.map((option) => {
                    const isSelected = value.includes(option.value)
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleOption(option.value)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded px-3 py-2 text-left text-base transition-colors',
                          isSelected
                            ? 'bg-amber-50 text-amber-700'
                            : 'hover:bg-slate-50'
                        )}
                      >
                        <div
                          className={cn(
                            'flex size-4 shrink-0 items-center justify-center rounded border',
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
