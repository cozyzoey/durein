import { Printer } from 'lucide-react'

import { SIDES, type BulletinDoc } from '@/entities/bulletin/model/types'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'
import { MM, ScaledBox } from '@/shared/ui/scaled-box'
import { SheetRoot } from './sheet-root'
import { SpreadView } from './spread-view'

export function PreviewDialog({
  open,
  onOpenChange,
  doc,
  printHref,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  doc: BulletinDoc
  printHref?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-3 overflow-hidden rounded-none p-0 sm:max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 pr-14">
          <div>
            <DialogTitle className="text-lg">A4 미리보기</DialogTitle>
            <DialogDescription className="text-base">
              인쇄 모양 그대로예요. 빗금은 용지에 이미 인쇄된 자리라 찍히지 않아요. Esc로 닫아요.
            </DialogDescription>
          </div>
          {printHref && (
            <Button asChild variant="outline" className="h-11 text-base">
              <a href={printHref} target="_blank" rel="noreferrer">
                <Printer /> 브라우저로 인쇄
              </a>
            </Button>
          )}
        </div>
        <div className="bg-muted flex-1 overflow-y-auto px-4 pb-8">
          {SIDES.map((side) => (
            <div key={side.key} className="mx-auto mt-4 w-full max-w-6xl">
              <p className="mb-2 text-base font-semibold">
                {side.label} · {side.description}
              </p>
              <div className="bg-white shadow">
                <ScaledBox width={297 * MM} height={210 * MM}>
                  <SheetRoot variant="print">
                    <SpreadView doc={doc} side={side.key} />
                  </SheetRoot>
                </ScaledBox>
              </div>
            </div>
          ))}
          <p className="text-muted-foreground mx-auto mt-4 max-w-6xl text-base">
            최종 인쇄는 발행할 때 만들어지는 PDF를 쓰세요. 인쇄 전에 큰 화면에서 한 번 확인하면 좋아요.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
