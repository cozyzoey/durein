import { Button } from '@durein/ui/button'

const ROLES = [
  { role: 'admin', label: '관리자' },
  { role: 'editor', label: '편집자' },
  { role: 'pending', label: '일반' },
]

export function LocalLogin({ next }: { next: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border p-4">
      <h2 className="text-base font-bold">시험 계정으로 로그인</h2>
      <div className="grid grid-cols-3 gap-2">
        {ROLES.map(({ role, label }) => (
          <Button key={role} asChild variant="outline" className="h-11 text-base">
            <a href={`/auth/local?${new URLSearchParams({ role, next })}`}>{label}</a>
          </Button>
        ))}
      </div>
      <p className="text-muted-foreground text-base">내 컴퓨터에서만 보여요.</p>
    </section>
  )
}
