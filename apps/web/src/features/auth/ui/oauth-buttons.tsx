import type { Provider } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { createClient } from '@durein/platform/supabase/client'
import { supabaseKey, supabaseUrl } from '@durein/platform/supabase/env'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'

import { GoogleLogo } from './google-logo'
import { KakaoLogo } from './kakao-logo'
import { LastLoginBadge } from './last-login-badge'

const providers = [
  {
    id: 'kakao',
    label: '카카오로 계속하기',
    Logo: KakaoLogo,
    className: 'bg-[#FEE500] text-black/85 hover:bg-[#FEE500]/90',
  },
  {
    id: 'google',
    label: 'Google로 계속하기',
    Logo: GoogleLogo,
    className: 'border border-[#747775] bg-white text-[#1f1f1f] hover:bg-neutral-50',
  },
] as const satisfies { id: Provider; label: string; Logo: typeof KakaoLogo; className: string }[]

export function OAuthButtons({ next }: { next: string }) {
  const [enabled, setEnabled] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseKey } })
      .then((res) => (res.ok ? res.json() : {}))
      .then((settings: { external?: Record<string, boolean> }) => setEnabled(settings.external ?? {}))
      .catch(() => setEnabled({}))
  }, [])

  async function handleSignIn(provider: Provider) {
    setBusy(true)
    const redirect = new URL('/auth/callback', window.location.origin)
    redirect.searchParams.set('next', next)
    redirect.searchParams.set('method', provider)
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: redirect.toString() },
    })
    if (error) {
      setBusy(false)
      toast.error('로그인을 시작하지 못했어요.')
    }
  }

  const visible = providers.filter((p) => enabled[p.id])
  if (visible.length === 0) return null

  return (
    <div className="flex flex-col gap-3">
      {visible.map((p) => (
        <Button
          key={p.id}
          type="button"
          size="lg"
          disabled={busy}
          onClick={() => handleSignIn(p.id)}
          className={cn('relative h-12 text-base', p.className)}
        >
          <p.Logo className="size-5" />
          {p.label}
          <LastLoginBadge method={p.id} />
        </Button>
      ))}
      <div className="text-muted-foreground flex items-center gap-3 text-base">
        <span className="bg-border h-px flex-1" />
        또는 이메일로
        <span className="bg-border h-px flex-1" />
      </div>
    </div>
  )
}
