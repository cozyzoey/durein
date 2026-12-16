
import { Menu } from 'lucide-react'
import { AppLink } from '@/shared/ui/app-link'
import { type ReactNode, useState } from 'react'

import { FeedbackSheet } from '@/features/feedback/ui/feedback-sheet'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

import { NavLinks, type ShellNavItem, useIsActive } from './nav-links'

export function MobileNav({ items, viewerBox }: { items: ShellNavItem[]; viewerBox: ReactNode }) {
  const isActive = useIsActive()
  const [open, setOpen] = useState(false)
  const primary = items.filter((item) => item.primary)
  const rest = items.filter((item) => !item.primary)
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {primary.map((item) => (
          <AppLink
            key={item.href}
            href={item.href}
            className={cn(
              'flex h-16 flex-col items-center justify-center gap-0.5 text-sm text-muted-foreground',
              isActive(item.match) && 'font-semibold text-foreground',
            )}
          >
            {item.icon}
            {item.label}
          </AppLink>
        ))}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex h-16 flex-col items-center justify-center gap-0.5 text-sm text-muted-foreground',
                rest.some((item) => isActive(item.match)) && 'font-semibold text-foreground',
              )}
            >
              <Menu className="size-5" />
              더보기
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="mx-auto max-w-lg gap-0 rounded-t-2xl p-4">
            <SheetTitle className="sr-only">더보기</SheetTitle>
            <div className="flex flex-col gap-1 pt-4">
              <NavLinks items={rest} onNavigate={() => setOpen(false)} />
            </div>
            <div className="mt-3 flex flex-col gap-2 border-t pt-3">
              {viewerBox}
              <FeedbackSheet
                trigger={
                  <Button variant="ghost" className="h-11 justify-start text-base">
                    의견 보내기
                  </Button>
                }
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  )
}
