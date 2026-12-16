import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useTransition } from 'react'
import { toast } from 'sonner'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { createBulletin } from '@/features/bulletin-publish/api/actions'
import { addDays, seoulToday, sundayOnOrAfter } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { PageHeader } from '@/shared/ui/page-header'

const loadNew = createServerFn().handler(async () => {
  await guardPage('/bulletins/new', 'editor')
  return { nextSunday: sundayOnOrAfter(addDays(seoulToday(), 1)) }
})

export const Route = createFileRoute('/_app/bulletins/new')({
  loader: () => loadNew(),
  head: () => pageHead('새 주보'),
  component: NewBulletinPage,
})

function NewBulletinPage() {
  const { nextSunday } = Route.useLoaderData()
  const router = useRouter()
  const [pending, start] = useTransition()

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    start(async () => {
      try {
        const { href } = await createBulletin({ data: { date: String(form.get('date')), source: String(form.get('source')) } })
        await router.navigate({ href })
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '만들지 못했어요.')
      }
    })
  }

  return (
    <main className="mx-auto w-full max-w-xl">
      <PageHeader title="새 주보" />
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 px-4 lg:px-8">
        <div className="flex flex-col gap-2">
          <Label htmlFor="date" className="text-base">
            주일 날짜
          </Label>
          <Input id="date" name="date" type="date" defaultValue={nextSunday} required className="h-12 text-base" />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-medium">시작할 내용</legend>
          <label className="flex min-h-11 items-center gap-3 text-base">
            <input type="radio" name="source" value="previous" defaultChecked className="size-5" />
            지난 주보 그대로 복사
          </label>
          <label className="flex min-h-11 items-center gap-3 text-base">
            <input type="radio" name="source" value="template" className="size-5" />
            기본 틀로 시작
          </label>
        </fieldset>
        <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
          만들기
        </Button>
      </form>
    </main>
  )
}
