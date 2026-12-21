import { useEffect } from 'react'

import { Button } from '@/shared/ui/button'

const RELOAD_WINDOW_MS = 10_000

function reloadOncePerPath() {
  const key = `route-error-reload:${location.pathname}`
  const last = Number(sessionStorage.getItem(key))
  if (Date.now() - last < RELOAD_WINDOW_MS) return
  sessionStorage.setItem(key, String(Date.now()))
  location.reload()
}

export function RouteError() {
  useEffect(reloadOncePerPath, [])

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="text-xl font-bold">화면을 불러오지 못했어요.</h1>
      <Button variant="outline" className="h-11 text-base" onClick={() => location.reload()}>
        다시 시도
      </Button>
    </main>
  )
}
