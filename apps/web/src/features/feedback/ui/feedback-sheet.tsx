import { useLocation } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'

import { APP_VERSION } from '@/shared/config/nav'
import { Button } from '@durein/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@durein/ui/sheet'
import { Textarea } from '@durein/ui/textarea'

const MAX_LENGTH = 4000

export function FeedbackSheet({ trigger }: { trigger: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname })
  const [open, setOpen] = useState(false)
  const [content, setContent] = useState('')
  const [trap, setTrap] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!content.trim()) return
    if (trap) {
      setOpen(false)
      return
    }
    setSending(true)
    const [{ createClient }, { toast }] = await Promise.all([
      import('@durein/platform/supabase/client'),
      import('sonner'),
    ])
    const { error } = await createClient().rpc('submit_feedback', {
      p_content: content,
      p_page_url: pathname,
      p_user_agent: navigator.userAgent,
      p_app_version: APP_VERSION,
    })
    setSending(false)
    if (error) {
      toast.error(error.message || '보내지 못했어요. 잠시 후 다시 해 주세요.')
      return
    }
    setContent('')
    setOpen(false)
    toast.success('의견을 보냈어요. 고맙습니다.')
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4 pt-2">
          <SheetHeader className="p-0">
            <SheetTitle className="text-lg">의견 보내기</SheetTitle>
            <SheetDescription className="text-base">불편한 점이나 바라는 기능을 자유롭게 적어 주세요.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-1.5">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={MAX_LENGTH}
              placeholder="예: 섬김표에서 내 이름만 모아 보고 싶어요."
              className="field-sizing-fixed h-[min(10.5rem,27dvh)] resize-none rounded-xl px-4 py-3 text-base leading-relaxed md:text-base"
              aria-label="의견"
              aria-describedby="feedback-count"
              autoFocus
            />
            <p id="feedback-count" className="text-muted-foreground text-right text-base tabular-nums">
              {content.length.toLocaleString()} / {MAX_LENGTH.toLocaleString()}
            </p>
          </div>
          <input
            tabIndex={-1}
            aria-hidden="true"
            className="absolute -left-[9999px] h-px w-px opacity-0"
            name="website"
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
          />
          <Button type="submit" size="lg" className="h-12 text-base" disabled={sending || !content.trim()}>
            {sending ? '보내는 중' : '보내기'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}
