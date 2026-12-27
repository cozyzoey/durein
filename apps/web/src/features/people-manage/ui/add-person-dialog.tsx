import { Plus } from 'lucide-react'
import { type FormEvent, useState, useTransition } from 'react'

import { notify } from '@durein/platform/notify'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { Button } from '@durein/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@durein/ui/dialog'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'

import { savePerson } from '../api/actions'
import { TITLES } from '../model/titles'

export function AddPersonDialog() {
  const save = useFormAction(savePerson)
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    start(async () => {
      const result = await save(data).catch(() => null)
      if (!result?.ok) return void notify('error', result?.message ?? '저장하지 못했어요.')
      void notify('success', '추가했어요.')
      setOpen(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-11 text-base">
          <Plus /> 사람 추가
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-sm:top-4 max-sm:translate-y-0 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg">사람 추가</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="person-name" className="text-base">
              이름
            </Label>
            <Input id="person-name" name="name" required maxLength={30} className="h-11 text-base md:text-base" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="person-title" className="text-base">
              직분
            </Label>
            <select
              id="person-title"
              name="title"
              defaultValue=""
              className="bg-background h-11 rounded-md border px-2 text-base"
            >
              <option value="">없음</option>
              {TITLES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" className="h-11 text-base" pending={pending}>
            추가
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
