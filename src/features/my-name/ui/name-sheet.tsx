import { type ReactNode, useState } from 'react'

import { saveMyName, useMyName } from '@/entities/viewer/model/use-my-name'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

export function NameSheet({ trigger, onSaved }: { trigger: ReactNode; onSaved?: () => void }) {
  const { name } = useMyName()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(name)

  function handleOpenChange(next: boolean) {
    if (next) setDraft(name)
    setOpen(next)
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const next = draft.trim()
    saveMyName(next)
    setOpen(false)
    if (next) onSaved?.()
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-w-lg gap-0 rounded-t-[28px] border-0 px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="bg-border mx-auto mb-4 h-1.5 w-10 rounded-full" />
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <SheetTitle className="text-[22px] font-bold">이름을 알려 주세요</SheetTitle>
            <SheetDescription className="text-base">
              섬김표와 봉사표에서 내 이름을 먼저 보여 드려요. 이 휴대폰에만 저장돼요.
            </SheetDescription>
          </div>
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="섬김표에 적힌 이름"
            aria-label="이름"
            className="bg-muted h-14 rounded-xl border-0 px-4 text-lg shadow-none"
          />
          <Button type="submit" className="press h-14 rounded-2xl text-[17px] font-bold">
            확인
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}
