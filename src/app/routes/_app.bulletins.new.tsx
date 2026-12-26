import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useTransition } from 'react'
import { toast } from 'sonner'

import { listTemplates } from '@/entities/bulletin/api/queries'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { createBulletin } from '@/features/bulletin-publish/api/actions'
import { addDays, seoulToday, sundayOnOrAfter } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { DesktopOnly } from '@/shared/ui/desktop-only'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { PageBody, PageHeader } from '@/shared/ui/page-header'

const loadNew = createServerFn().handler(async () => {
  const { supabase } = await guardPage('/bulletins/new', 'unreleased')
  return { nextSunday: sundayOnOrAfter(addDays(seoulToday(), 1)), templates: await listTemplates(supabase) }
})

export const Route = createFileRoute('/_app/bulletins/new')({
  loader: () => loadNew(),
  head: () => pageHead('새 주보'),
  component: NewBulletinPage,
})

function Choice({
  value,
  label,
  hint,
  defaultChecked,
}: {
  value: string
  label: string
  hint: string
  defaultChecked?: boolean
}) {
  return (
    <label className="bg-card has-checked:border-primary has-checked:ring-primary/30 flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 has-checked:ring-2">
      <input type="radio" name="source" value={value} defaultChecked={defaultChecked} className="size-5" />
      <span className="flex flex-col">
        <span className="text-base font-semibold">{label}</span>
        <span className="text-muted-foreground text-base">{hint}</span>
      </span>
    </label>
  )
}

function NewBulletinPage() {
  const { nextSunday, templates } = Route.useLoaderData()
  const router = useRouter()
  const [pending, start] = useTransition()

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    start(async () => {
      try {
        const { href } = await createBulletin({
          data: { date: String(form.get('date')), source: String(form.get('source')) },
        })
        await router.navigate({ href })
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '만들지 못했어요.')
      }
    })
  }

  return (
    <DesktopOnly backHref="/bulletins">
      <main className="w-full pb-10">
        <PageHeader title="새 주보" />
        <PageBody>
          <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="date" className="text-base">
                주일 날짜
              </Label>
              <Input id="date" name="date" type="date" defaultValue={nextSunday} required className="h-12 text-base" />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 flex w-full items-center justify-between text-base font-medium">
                템플릿
                <AppLink href="/bulletins/templates" className="text-primary text-base font-normal">
                  템플릿 관리
                </AppLink>
              </legend>
              <Choice
                value="previous"
                label="지난주와 같게"
                hint="지난주 배치와 내용을 그대로 가져와요"
                defaultChecked
              />
              {templates.map((template) => (
                <Choice
                  key={template.id}
                  value={`saved:${template.id}`}
                  label={template.name}
                  hint="이 배치에 지난주 내용을 채워요"
                />
              ))}
              <Choice value="basic" label="기본 틀" hint="두레교회 인쇄 용지에 맞춘 빈 틀로 시작해요" />
            </fieldset>
            <Button type="submit" size="lg" className="h-12 text-base" pending={pending}>
              만들기
            </Button>
          </form>
        </PageBody>
      </main>
    </DesktopOnly>
  )
}
