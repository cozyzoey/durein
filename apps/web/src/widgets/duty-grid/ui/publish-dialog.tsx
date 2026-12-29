import { shortDateWithDay } from '@durein/platform/dates'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@durein/ui/alert-dialog'

export type PublishTarget = { dates: string[]; emptyCount: number }

export function PublishDialog({
  target: { dates, emptyCount },
  onClose,
  onPublish,
}: {
  target: PublishTarget
  onClose: () => void
  onPublish: () => void
}) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{dates.length}주를 공개할까요?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            공개하면 누구나 볼 수 있어요.
            {emptyCount > 0 && ` 배정이 없는 ${emptyCount}주는 공개하지 않아요.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="flex max-h-[40dvh] flex-wrap gap-2 overflow-y-auto text-base font-semibold tabular-nums">
          {dates.map((date) => (
            <li key={date} className="bg-muted rounded-md px-2.5 py-1">
              {shortDateWithDay(date)}
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 text-base">취소</AlertDialogCancel>
          <AlertDialogAction className="h-11 text-base" onClick={onPublish}>
            공개
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
