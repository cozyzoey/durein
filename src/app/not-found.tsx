import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'

export function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="text-xl font-bold">찾는 화면이 없어요.</h1>
      <Button asChild variant="outline" className="h-11 text-base">
        <AppLink href="/bulletins">주보로 가기</AppLink>
      </Button>
    </main>
  )
}
