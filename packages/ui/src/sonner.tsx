import { Check, ExclamationMark, Info, LoaderCircle } from 'lucide-react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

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

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-center"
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
  )
}

export { Toaster }
