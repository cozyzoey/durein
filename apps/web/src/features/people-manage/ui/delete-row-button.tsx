import { Trash2 } from 'lucide-react'
import { useState } from 'react'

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

export function DeleteRowButton({
  name,
  description,
  onDelete,
}: {
  name: string
  description: string
  onDelete: () => Promise<unknown>
}) {
  const [pending, setPending] = useState(false)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          type="button"
          className="text-muted-foreground hover:text-destructive size-11"
          aria-label={`${name} 삭제`}
          disabled={pending}
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{name}, 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 text-base">취소</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive hover:bg-destructive-hover h-11 text-base text-white"
            onClick={async () => {
              setPending(true)
              await onDelete()
              setPending(false)
            }}
          >
            삭제
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
