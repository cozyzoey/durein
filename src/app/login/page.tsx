import type { Metadata } from 'next'
import Link from 'next/link'

import { LoginForm } from '@/features/auth/ui/login-form'
import { safeNext } from '@/shared/lib/safe-next'

export const metadata: Metadata = { title: '로그인' }

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next, error } = await searchParams
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <Link href="/bulletins" className="text-2xl font-extrabold tracking-tight">
        두레인
      </Link>
      <h1 className="text-xl font-bold">로그인</h1>
      {error && <p className="rounded-md bg-destructive/10 p-3 text-base text-destructive">링크가 만료됐어요. 다시 받아 주세요.</p>}
      <LoginForm next={safeNext(typeof next === 'string' ? next : undefined)} />
    </main>
  )
}
