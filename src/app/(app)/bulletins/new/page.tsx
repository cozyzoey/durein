import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getViewer } from '@/entities/viewer/api/get-viewer'
import { createBulletin } from '@/features/bulletin-publish/api/actions'
import { addDays, seoulToday, sundayOnOrAfter } from '@/shared/lib/dates'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '새 주보' }

export default async function NewBulletinPage() {
  const viewer = await getViewer()
  if (!viewer.isEditor) redirect('/bulletins')
  const nextSunday = sundayOnOrAfter(addDays(seoulToday(), 1))
  return (
    <main className="mx-auto w-full max-w-xl">
      <PageHeader title="새 주보" />
      <form action={createBulletin} className="flex flex-col gap-5 px-4 lg:px-8">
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
        <Button type="submit" size="lg" className="h-12 text-base">
          만들기
        </Button>
      </form>
    </main>
  )
}
