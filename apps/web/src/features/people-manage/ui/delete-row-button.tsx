import { Trash2 } from 'lucide-react'
import { useTransition } from 'react'

import { notify } from '@durein/platform/notify'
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
} from '@durein/ui/alert-dialog'
import { Button } from '@durein/ui/button'

type Result = { ok: boolean; message: string } | null

export function DeleteRowButton({
  name,
  description,
  onDelete,
}: {
  name: string
  description: string
  onDelete: () => Promise<Result>
}) {
  const [pending, start] = useTransition()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive size-11"
          aria-label={`${name} 삭제`}
          disabled={pending}
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{name}을(를) 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 text-base">취소</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive hover:bg-destructive/90 h-11 text-base text-white"
            onClick={() =>
              start(async () => {
                const result = await onDelete()
                void notify(result?.ok ? 'success' : 'error', result?.message ?? '지우지 못했어요.')
              })
            }
          >
            삭제
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
