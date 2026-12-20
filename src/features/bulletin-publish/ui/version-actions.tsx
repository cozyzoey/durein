import { useRouter } from '@tanstack/react-router'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'

import { regeneratePdf, restoreVersion } from '../api/actions'

export function VersionActions({ versionId, pdfUrl }: { versionId: string; pdfUrl: string | null }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [action, setAction] = useState<'pdf' | 'restore'>()

  function handleRegenerate() {
    setAction('pdf')
    start(async () => {
      const result = await regeneratePdf({ data: versionId })
      if (result.ok) toast.success('PDF를 만들었어요.')
      else toast.error(result.message)
      router.invalidate()
    })
  }

  function handleRestore() {
    setAction('restore')
    start(async () => {
      const result = await restoreVersion({ data: versionId })
      if (result.ok) toast.success('초안을 이 판 내용으로 되돌렸어요.')
      else toast.error(result.message)
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {pdfUrl ? (
        <Button asChild variant="outline" className="h-11 text-base">
          <a href={pdfUrl} target="_blank" rel="noreferrer">
            PDF
          </a>
        </Button>
      ) : (
        <Button
          variant="outline"
          className="h-11 text-base"
          onClick={handleRegenerate}
          disabled={pending}
          pending={pending && action === 'pdf'}
        >
          PDF 만들기
        </Button>
      )}
      <Button
        variant="ghost"
        className="h-11 text-base"
        onClick={handleRestore}
        disabled={pending}
        pending={pending && action === 'restore'}
      >
        이 판으로 초안 되돌리기
      </Button>
    </div>
  )
}
