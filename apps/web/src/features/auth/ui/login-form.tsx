import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'

import { welcomePath } from '@/shared/lib/welcome-path'
import { refreshViewer } from '@durein/platform/use-viewer'
import { createClient } from '@durein/platform/supabase/client'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'

import { LastLoginBadge } from './last-login-badge'

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleSend(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const redirect = new URL('/auth/callback', window.location.origin)
    redirect.searchParams.set('next', next)
    redirect.searchParams.set('method', 'email')
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirect.toString() },
    })
    setBusy(false)
    if (error) {
      toast.error(error.message.includes('rate') ? '잠시 후 다시 시도해 주세요.' : '메일을 보내지 못했어요.')
      return
    }
    setSent(true)
  }

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) {
      toast.error('코드가 맞지 않거나 만료됐어요.')
      return
    }
    await refreshViewer()
    await router.navigate({ href: welcomePath(next, 'email'), replace: true })
  }

  if (sent) {
    return (
      <form onSubmit={handleVerify} className="flex flex-col gap-4">
        <p className="text-base leading-relaxed">
          <strong>{email}</strong> 으로 로그인 메일을 보냈어요. 메일의 링크를 누르거나, 메일에 적힌 6자리 코드를 아래에
          입력하세요.
        </p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="code" className="text-base">
            코드
          </Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="h-12 text-base tracking-widest"
          />
        </div>
        <Button type="submit" size="lg" className="h-12 text-base" pending={busy} disabled={code.trim().length < 6}>
          코드로 로그인
        </Button>
        <Button type="button" variant="ghost" className="h-11 text-base" onClick={() => setSent(false)}>
          다른 이메일로 받기
        </Button>
      </form>
    )
  }

  return (
    <form onSubmit={handleSend} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-base">
          이메일
        </Label>
        <Input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-12 text-base"
          placeholder="name@example.com"
        />
      </div>
      <Button type="submit" size="lg" className="relative h-12 text-base" pending={busy}>
        {busy ? '보내는 중' : '로그인 메일 받기'}
        <LastLoginBadge method="email" />
      </Button>
      <p className="text-muted-foreground text-base">
        처음이면 자동으로 계정이 만들어져요. 관리자가 편집자로 승인하면 고칠 수도 있어요.
      </p>
    </form>
  )
}
