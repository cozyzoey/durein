import { useRouter } from '@tanstack/react-router'
import { LayoutTemplate } from 'lucide-react'
import { type FormEvent, useState, useTransition } from 'react'
import { toast } from 'sonner'

import { applyTemplate } from '@/entities/bulletin/model/template'
import type { BulletinDoc, BulletinTemplate } from '@/entities/bulletin/model/types'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@durein/ui/popover'

import { createTemplate, loadTemplateDoc, saveTemplate } from '../api/actions'

export type TemplateSummary = Pick<BulletinTemplate, 'id' | 'name'>

export function TemplateMenu({
  templates,
  date,
  doc,
  onApply,
}: {
  templates: TemplateSummary[]
  date: string
  doc: BulletinDoc
  onApply: (doc: BulletinDoc) => void
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'apply' | 'save'>('apply')
  const [pending, start] = useTransition()

  function run(task: () => Promise<string>) {
    start(async () => {
      try {
        toast.success(await task())
        setOpen(false)
        await router.invalidate()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '처리하지 못했어요.')
      }
    })
  }

  function apply(template: TemplateSummary) {
    run(async () => {
      const layout = await loadTemplateDoc({ data: template.id })
      onApply(applyTemplate(layout, doc, date))
      return `'${template.name}' 배치를 적용했어요. Ctrl+Z로 되돌려요.`
    })
  }

  function saveNew(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '')
    run(async () => {
      await createTemplate({ data: { name, from: 'latest', doc } })
      return `'${name.trim()}' 템플릿으로 저장했어요.`
    })
  }

  function overwrite(template: TemplateSummary) {
    run(async () => {
      await saveTemplate({ data: { id: template.id, doc } })
      return `'${template.name}' 템플릿을 지금 배치로 바꿨어요.`
    })
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setMode('apply')
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="secondary" className="press h-11 rounded-xl px-3.5 text-base" pending={pending}>
          <LayoutTemplate /> 템플릿
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded-2xl p-2">
        <div role="tablist" className="bg-secondary mb-2 grid grid-cols-2 gap-1 rounded-xl p-1">
          {(['apply', 'save'] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              onClick={() => setMode(key)}
              className="aria-selected:bg-background h-11 rounded-lg text-base font-semibold aria-selected:shadow-sm"
            >
              {key === 'apply' ? '적용' : '지금 배치 저장'}
            </button>
          ))}
        </div>
        {mode === 'apply' ? (
          <div className="flex flex-col">
            {templates.map((template) => (
              <button
                key={template.id}
                type="button"
                disabled={pending}
                onClick={() => apply(template)}
                className="hover:bg-accent flex min-h-12 items-center rounded-xl px-3 text-left text-base font-semibold"
              >
                {template.name}
              </button>
            ))}
            {templates.length === 0 && (
              <p className="text-muted-foreground px-3 py-3 text-base">
                저장한 템플릿이 없어요. 지금 배치를 저장해 보세요.
              </p>
            )}
            <p className="text-muted-foreground px-3 pt-2 pb-1 text-base">
              틀 자리와 글자 크기만 바꾸고 내용은 그대로 둬요.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <form onSubmit={saveNew} className="flex gap-2 px-1">
              <Input name="name" required maxLength={40} placeholder="새 템플릿 이름" className="h-11 text-base" />
              <Button type="submit" className="h-11 rounded-xl text-base" pending={pending}>
                저장
              </Button>
            </form>
            {templates.length > 0 && (
              <>
                <p className="text-muted-foreground px-3 pt-1 text-base">있는 템플릿에 덮어쓰기</p>
                {templates.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    disabled={pending}
                    onClick={() => overwrite(template)}
                    className="hover:bg-accent flex min-h-12 items-center justify-between rounded-xl px-3 text-left text-base font-semibold"
                  >
                    {template.name}
                    <span className="text-muted-foreground font-normal">덮어쓰기</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
