import { type ReactNode, useEffect } from 'react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
  actions?: ReactNode
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  actions,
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
        className="animate-in slide-in-from-bottom-5 max-h-[90vh] w-full max-w-[500px] overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
          <h2 className="text-xl font-semibold text-amber-600">{title}</h2>
        </div>
        <div className="max-h-[calc(90vh-140px)] overflow-y-auto p-5">
          {children}
        </div>
        {actions && (
          <div className="flex justify-end gap-2.5 px-6 py-4">
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
