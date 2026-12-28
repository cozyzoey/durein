import type { ReactNode } from 'react'

import { cn } from '@durein/ui/lib/utils'

import './print-font.css'
import s from './sheet.module.css'

export function SheetRoot({
  variant,
  className,
  children,
}: {
  variant: 'print' | 'screen'
  className?: string
  children: ReactNode
}) {
  return <div className={cn(s.sheet, variant === 'print' ? s.print : s.screen, className)}>{children}</div>
}

export const sheetClasses = s
