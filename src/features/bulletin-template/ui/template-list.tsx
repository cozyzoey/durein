import { useRouter } from '@tanstack/react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState, useTransition } from 'react'
import { toast } from 'sonner'

import type { BulletinTemplate } from '@/entities/bulletin/model/types'
import { formatDateTime } from '@/shared/lib/dates'
import { AppLink } from '@/shared/ui/app-link'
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
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'

import { createTemplate, deleteTemplate, renameTemplate } from '../api/actions'

type Summary = Omit<BulletinTemplate, 'doc'>

function useRun() {
  const router = useRouter()
  const [pending, start] = useTransition()
  function run(task: () => Promise<unknown>, done?: string) {
    start(async () => {
      try {
        await task()
        if (done) toast.success(done)
        await router.invalidate()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '처리하지 못했어요.')
      }
    })
  }
  return { pending, run, router }
}

function NameDialog({
  title,
  description,
  initial,
  submitLabel,
  trigger,
  onSubmit,
  children,
}: {
  title: string
  description: string
  initial: string
  submitLabel: string
  trigger: React.ReactNode
  onSubmit: (name: string, form: FormData) => void
  children?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit(String(form.get('name')), form)
    setOpen(false)
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-lg">{title}</DialogTitle>
        <DialogDescription className="text-base">{description}</DialogDescription>
        <form onSubmit={handle} className="flex flex-col gap-4">
          <Input
            name="name"
            defaultValue={initial}
            maxLength={40}
            required
            autoFocus
            className="h-11 text-base"
            placeholder="예: 성탄 주일"
          />
          {children}
          <Button type="submit" className="h-11 text-base">
            {submitLabel}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function NewTemplateButton() {
  const { pending, run, router } = useRun()
  return (
    <NameDialog
      title="새 템플릿"
      description="배치를 이름 붙여 저장해 두고 주보를 만들 때 골라 써요."
      initial=""
      submitLabel="만들고 배치 편집"
      trigger={
        <Button className="h-11 text-base" disabled={pending}>
          <Plus /> 새 템플릿
        </Button>
      }
      onSubmit={(name, form) =>
        run(async () => {
          const { id } = await createTemplate({
            data: { name, from: form.get('from') === 'basic' ? 'basic' : 'latest' },
          })
          await router.navigate({ href: `/bulletins/templates/${id}` })
        })
      }
    >
      <fieldset className="flex flex-col gap-1">
        <label className="flex min-h-11 items-center gap-3 text-base">
          <input type="radio" name="from" value="latest" defaultChecked className="size-5" />
          가장 최근 주보의 배치에서 시작
        </label>
        <label className="flex min-h-11 items-center gap-3 text-base">
          <input type="radio" name="from" value="basic" className="size-5" />
          기본 틀에서 시작
        </label>
      </fieldset>
    </NameDialog>
  )
}

export function TemplateList({ templates }: { templates: Summary[] }) {
  const { pending, run } = useRun()
  if (templates.length === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-base">
        저장한 템플릿이 없어요. 새 템플릿을 만들어 보세요.
      </p>
    )
  }
  return (
    <ul className="flex flex-col gap-3">
      {templates.map((template) => (
        <li key={template.id} className="bg-card flex items-center gap-3 rounded-2xl border px-5 py-4">
          <div className="mr-auto min-w-0">
            <div className="truncate text-lg font-semibold">{template.name}</div>
            <div className="text-muted-foreground text-base">{formatDateTime(template.updated_at)} 수정</div>
          </div>
          <Button asChild variant="secondary" className="h-11 text-base">
            <AppLink href={`/bulletins/templates/${template.id}`}>배치 편집</AppLink>
          </Button>
          <NameDialog
            title="이름 바꾸기"
            description="주보를 만들 때 이 이름으로 골라요."
            initial={template.name}
            submitLabel="바꾸기"
            trigger={
              <Button variant="ghost" size="icon" className="size-11" aria-label="이름 바꾸기" disabled={pending}>
                <Pencil />
              </Button>
            }
            onSubmit={(name) => run(() => renameTemplate({ data: { id: template.id, name } }))}
          />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive size-11"
                aria-label="삭제"
                disabled={pending}
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{template.name} 템플릿을 지울까요?</AlertDialogTitle>
                <AlertDialogDescription className="text-base">이미 만든 주보는 그대로 남아요.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="h-11 text-base">취소</AlertDialogCancel>
                <AlertDialogAction
                  className="h-11 text-base"
                  onClick={() => run(() => deleteTemplate({ data: template.id }), '지웠어요.')}
                >
                  지우기
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </li>
      ))}
    </ul>
  )
}
