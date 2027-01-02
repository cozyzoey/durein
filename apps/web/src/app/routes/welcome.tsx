import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { setCookie } from '@tanstack/react-start/server'

import { WelcomeForm } from '@/features/profile/ui/welcome-form'
import { LAST_LOGIN_COOKIE, toLoginMethod } from '@/shared/lib/login-method'
import { safeNext } from '@/shared/lib/safe-next'
import { pageHead } from '@durein/platform/head'
import { guardPage } from '@durein/platform/viewer.server'

const checkName = createServerFn()
  .validator(({ next, method }: { next?: string; method?: string }) => ({
    next: safeNext(next),
    method: toLoginMethod(method),
  }))
  .handler(async ({ data: { next, method } }) => {
    const { viewer } = await guardPage(next, 'member')
    if (method) setCookie(LAST_LOGIN_COOKIE, method, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
    if (viewer.displayName || viewer.role === 'rejected') throw redirect({ href: next })
  })

export const Route = createFileRoute('/welcome')({
  validateSearch: (search: Record<string, unknown>): { next?: string; method?: string } => ({
    next: typeof search.next === 'string' ? search.next : undefined,
    method: toLoginMethod(search.method),
  }),
  loaderDeps: ({ search }) => ({ next: safeNext(search.next), method: search.method }),
  loader: ({ deps }) => checkName({ data: deps }),
  head: () => pageHead('이름 입력'),
  component: WelcomePage,
})

function WelcomePage() {
  const { next } = Route.useLoaderDeps()
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <h1 className="text-xl font-bold">이름을 알려 주세요</h1>
      <WelcomeForm next={next} />
    </main>
  )
}
