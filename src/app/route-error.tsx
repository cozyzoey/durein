import { useRouter } from '@tanstack/react-router'

import { Button } from '@/shared/ui/button'

export function RouteError() {
  const router = useRouter()
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="text-xl font-bold">화면을 불러오지 못했어요.</h1>
      <Button variant="outline" className="h-11 text-base" onClick={() => router.invalidate()}>
        다시 시도
      </Button>
    </main>
  )
}
