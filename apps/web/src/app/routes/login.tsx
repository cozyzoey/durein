import { createFileRoute } from '@tanstack/react-router'

import { LocalLogin } from '@/features/auth/ui/local-login'
import { LoginForm } from '@/features/auth/ui/login-form'
import { OAuthButtons } from '@/features/auth/ui/oauth-buttons'
import { pageHead } from '@durein/platform/head'
import { safeNext } from '@/shared/lib/safe-next'
import { AppLink } from '@durein/ui/app-link'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { next?: string; error?: string } => ({
    next: typeof search.next === 'string' ? search.next : undefined,
    error: search.error ? '1' : undefined,
  }),
  head: () => pageHead('로그인'),
  component: LoginPage,
})

function LoginPage() {
  const { next, error } = Route.useSearch()
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <AppLink href="/" className="text-2xl font-extrabold tracking-tight">
        두레인
      </AppLink>
      <h1 className="text-xl font-bold">로그인</h1>
      {error && (
        <p className="border-destructive/40 text-destructive rounded-md border p-3 text-base">
          로그인하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      {import.meta.env.DEV && import.meta.env.VITE_LOCAL_LOGIN && <LocalLogin next={safeNext(next)} />}
      <OAuthButtons next={safeNext(next)} />
      <LoginForm next={safeNext(next)} />
    </main>
  )
}
