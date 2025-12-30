import { useEffect, useRef, useState } from 'react'

import { cn } from '@/shared/lib'

interface PopoverProps {
  trigger: React.ReactNode | ((isOpen: boolean) => React.ReactNode)
  children: React.ReactNode
  align?: 'start' | 'end'
}

export function Popover({ trigger, children, align = 'end' }: PopoverProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  return (
    <div ref={containerRef} className="relative">
      <div onClick={() => setIsOpen(!isOpen)}>
        {typeof trigger === 'function' ? trigger(isOpen) : trigger}
      </div>
      {isOpen && (
        <div
          className={cn(
            'absolute top-full z-50 mt-2 min-w-[160px] rounded-lg bg-white p-2 shadow-lg',
            align === 'end' ? 'right-0' : 'left-0'
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}

interface PopoverItemProps {
  children: React.ReactNode
  onClick: () => void
}

export function PopoverItem({ children, onClick }: PopoverItemProps) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-base text-slate-700 transition-colors outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
    >
      {children}
    </button>
  )
}
