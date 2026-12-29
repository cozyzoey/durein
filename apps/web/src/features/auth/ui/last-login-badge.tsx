import { useSyncExternalStore } from 'react'

import { LAST_LOGIN_COOKIE, type LoginMethod } from '@/shared/lib/login-method'
import { Badge } from '@durein/ui/badge'

function subscribe() {
  return () => {}
}

function readCookies() {
  return document.cookie
}

export function LastLoginBadge({ method }: { method: LoginMethod }) {
  const cookies = useSyncExternalStore(subscribe, readCookies, () => '')
  if (!cookies.split('; ').includes(`${LAST_LOGIN_COOKIE}=${method}`)) return null
  return (
    <Badge className="bg-foreground text-background ring-background absolute -top-4 right-1 text-base ring-2">
      최근 로그인
    </Badge>
  )
}
