import { Send } from 'lucide-react'
import { useRouter } from '@tanstack/react-router'
import { useTransition } from 'react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

import { publishBulletin } from '../api/actions'

export function PublishButton({
  bulletinId,
  date,
  beforePublish,
  disabled,
  className,
}: {
  bulletinId: string
  date: string
  beforePublish: () => Promise<void>
  disabled?: boolean
  className?: string
}) {
  const router = useRouter()
  const [pending, start] = useTransition()

  function handlePublish() {
    start(async () => {
      await beforePublish()
      const result = await publishBulletin({ data: bulletinId })
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      if (result.pdfError) toast.warning('발행했지만 PDF를 만들지 못했어요. 발행 이력에서 다시 만들 수 있어요.')
      else toast.success('발행했어요. PDF도 만들었어요.')
      router.navigate({ href: `/bulletins/${date}?v=${result.versionNo}` })
    })
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button className={cn('press h-11 rounded-xl text-base', className)} disabled={disabled} pending={pending}>
          <Send /> {pending ? '발행 중' : '발행하기'}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>이 주보를 발행할까요?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            지금 내용이 새 판으로 남고, 링크로 누구나 볼 수 있어요. A4 PDF도 함께 만들어요. 인쇄 전에 큰 화면에서
            미리보기로 한 번 확인하세요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 text-base">취소</AlertDialogCancel>
          <AlertDialogAction className="h-11 text-base" onClick={handlePublish}>
            발행
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
