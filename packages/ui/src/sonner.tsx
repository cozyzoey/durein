import { Check, ExclamationMark, Info, LoaderCircle } from 'lucide-react'
import { useCallback, useSyncExternalStore } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

import { trackKeyboardInset } from './lib/keyboard-inset'
import { cn } from './lib/utils'

function ToastIcon({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={cn('grid size-6 place-items-center rounded-full text-white', className)}>{children}</span>
}

const icons: ToasterProps['icons'] = {
  success: (
    <ToastIcon className="bg-primary">
      <Check className="size-4" strokeWidth={3} />
    </ToastIcon>
  ),
  error: (
    <ToastIcon className="bg-destructive">
      <ExclamationMark className="size-4" strokeWidth={3} />
    </ToastIcon>
  ),
  warning: (
    <ToastIcon className="bg-amber-500">
      <ExclamationMark className="size-4" strokeWidth={3} />
    </ToastIcon>
  ),
  info: (
    <ToastIcon className="bg-muted-foreground">
      <Info className="size-4" strokeWidth={3} />
    </ToastIcon>
  ),
  loading: <LoaderCircle className="text-muted-foreground size-6 animate-spin" />,
}

const MENU_AT_BOTTOM = '(width < 48rem)'
const ABOVE_MENU = {
  bottom: 'max(5.5rem + env(safe-area-inset-bottom), var(--keyboard-inset, 0px) + 1rem)',
}

function watchMenu(onChange: () => void) {
  const query = window.matchMedia(MENU_AT_BOTTOM)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

function Toaster(props: ToasterProps) {
  const aboveMenu = useSyncExternalStore(
    watchMenu,
    () => window.matchMedia(MENU_AT_BOTTOM).matches,
    () => false,
  )
  const area = useCallback((node: HTMLDivElement | null) => {
    if (node) return trackKeyboardInset(node, () => window.innerHeight)
  }, [])
  return (
    <div ref={area} className="contents">
      <Sonner
        theme="light"
        position={aboveMenu ? 'bottom-center' : 'top-center'}
        offset={aboveMenu ? ABOVE_MENU : undefined}
        mobileOffset={aboveMenu ? ABOVE_MENU : undefined}
        className="toaster group"
        icons={icons}
        toastOptions={{
          classNames: {
            toast:
              'max-[20rem]:flex-wrap! gap-3! px-4! py-3.5! text-base! shadow-[0_1px_2px_rgb(31_28_25/0.06),0_8px_24px_rgb(31_28_25/0.12)]!',
            content: 'max-[20rem]:max-h-40 max-[20rem]:flex-1! max-[20rem]:basis-1/2! max-[20rem]:overflow-y-auto',
            title: 'font-semibold! [overflow-wrap:anywhere]',
            icon: 'm-0! size-6!',
            actionButton: 'h-11! px-4! text-base! max-[20rem]:mx-0! max-[20rem]:w-full! max-[20rem]:justify-center!',
          },
        }}
        style={
          {
            '--normal-bg': 'var(--popover)',
            '--normal-text': 'var(--popover-foreground)',
            '--normal-border': 'var(--border)',
            '--border-radius': '12px',
          } as React.CSSProperties
        }
        {...props}
      />
    </div>
  )
}

export { Toaster }
