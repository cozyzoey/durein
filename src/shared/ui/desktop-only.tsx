import { Monitor } from 'lucide-react'
import type { ReactNode } from 'react'

import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'

export function DesktopOnly({ children, backHref }: { children: ReactNode; backHref: string }) {
  return (
    <>
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center md:hidden">
        <Monitor className="text-muted-foreground size-10" />
        <p className="text-lg font-bold">주보 편집은 컴퓨터에서 해 주세요</p>
        <p className="text-muted-foreground text-base">휴대폰에서는 발행된 주보를 볼 수 있어요.</p>
        <Button asChild variant="outline" className="h-11 text-base">
          <AppLink href={backHref}>돌아가기</AppLink>
        </Button>
      </div>
      <div className="hidden md:contents">{children}</div>
    </>
  )
}
