import { type ReactNode } from 'react'

import { cn } from '@/shared/lib'

export type ModalColorType =
  | 'primary'
  | 'purple'
  | 'sunday'
  | 'friday'
  | 'special'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
  headerColor?: ModalColorType
  actions?: ReactNode
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  headerColor = 'primary',
  actions,
}: ModalProps) {
  if (!isOpen) return null

  const headerStyles: Record<ModalColorType, string> = {
    primary: 'bg-gradient-to-br from-[#c97a5c] to-[#b5614a]',
    purple: 'bg-gradient-to-br from-purple-500 to-purple-600',
    sunday: 'bg-gradient-to-br from-stone-500 to-stone-600',
    friday: 'bg-gradient-to-br from-sky-500 to-sky-600',
    special: 'bg-gradient-to-br from-slate-500 to-slate-600',
  }

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-in slide-in-from-bottom-5 max-h-[90vh] w-full max-w-[500px] overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={cn('px-6 py-5', headerStyles[headerColor])}>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
        </div>
        <div className="max-h-[calc(90vh-140px)] overflow-y-auto p-5">
          {children}
        </div>
        {actions && (
          <div className="flex justify-end gap-2.5 bg-slate-50 px-6 py-4">
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
