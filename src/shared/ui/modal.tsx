import { type ReactNode, useEffect } from 'react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
  actions?: ReactNode
  headerRight?: ReactNode
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  actions,
  headerRight,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-in slide-in-from-bottom-5 flex max-h-[90svh] w-full max-w-[500px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between px-5 py-6">
          <h2 className="text-2xl font-semibold text-amber-600">{title}</h2>
          {headerRight}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {children}
        </div>
        {actions && (
          <div className="flex shrink-0 justify-end gap-2.5 px-5 pt-3 pb-4 shadow-[0_-1px_3px_rgba(0,0,0,0.08)]">
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
