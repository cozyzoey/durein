import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'

function elapsedLabel(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m ? `${m}분 ${s}초` : `${s}초`
}

export function AgentProgress() {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const started = Date.now()
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div role="status" className="bg-muted flex items-start gap-3 rounded-md p-4 text-base">
      <LoaderCircle className="text-primary mt-0.5 size-5 shrink-0 animate-spin" aria-hidden />
      <div className="flex flex-col gap-1">
        <p className="font-medium">
          AI가 배정하는 중이에요 <span aria-hidden>({elapsedLabel(seconds)})</span>
        </p>
        <p className="text-muted-foreground">
          {seconds < 150
            ? '보통 1~2분 걸려요. 끝날 때까지 이 화면을 열어 두세요.'
            : '평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요.'}
        </p>
      </div>
    </div>
  )
}
