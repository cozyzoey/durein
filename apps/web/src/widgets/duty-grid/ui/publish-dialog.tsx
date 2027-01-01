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
import { useReturnFocus } from '@durein/ui/lib/use-return-focus'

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
  const returnFocus = useReturnFocus()
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent {...returnFocus} className="flex max-h-[calc(100%-1rem)] flex-col overflow-y-auto max-sm:p-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{dates.length}주를 공개할까요?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            공개하면 누구나 볼 수 있어요.
            {emptyCount > 0 && ` 배정이 없는 ${emptyCount}주는 공개하지 않아요.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul
          tabIndex={0}
          aria-label="공개할 날짜"
          className="focus-visible:ring-ring flex max-h-[40dvh] min-h-13 flex-wrap gap-2 overflow-y-auto rounded-md p-1 text-base font-semibold tabular-nums outline-none focus-visible:ring-2"
        >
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
