import { type HistoryState, useRouter } from '@tanstack/react-router'
import { Check, Pencil } from 'lucide-react'
import { type MouseEvent, useEffect, useRef, useState } from 'react'

import { Button } from './button'

declare module '@tanstack/react-router' {
  interface HistoryState {
    focusModeToggle?: boolean
  }
}

const DOUBLE_TAP_MS = 500
let lastToggle = -DOUBLE_TAP_MS

export function ModeToggle({
  editing,
  href,
  getState,
}: {
  editing: boolean
  href: string
  getState?: () => HistoryState
}) {
  const router = useRouter()
  const button = useRef<HTMLButtonElement>(null)
  const [pending, setPending] = useState(false)
  const Icon = editing ? Check : Pencil

  useEffect(() => {
    if (router.state.location.state.focusModeToggle && document.activeElement === document.body) {
      button.current?.focus({ preventScroll: true })
    }
  }, [router])

  async function toggle(event: MouseEvent) {
    const byKeyboard = event.detail === 0
    if (!byKeyboard && event.timeStamp - lastToggle < DOUBLE_TAP_MS) return
    lastToggle = event.timeStamp
    setPending(true)
    router.clearCache({ filter: ({ pathname }) => pathname.replace(/\/$/, '') === href })
    try {
      await router.navigate({ href, state: { ...getState?.(), focusModeToggle: byKeyboard || undefined } })
    } finally {
      setPending(false)
    }
  }

  return (
    <Button
      ref={button}
      variant={editing ? 'default' : 'secondary'}
      pending={pending}
      onKeyDown={(event) => event.repeat && event.preventDefault()}
      onClick={(event) => void toggle(event)}
      className="press h-11 gap-1.5 rounded-xl text-base font-semibold has-[>svg]:px-3.5 max-[359px]:w-11 max-[359px]:has-[>svg]:px-0 md:h-12 md:gap-2 md:text-[17px] md:has-[>svg]:px-4 md:[&_svg:not([class*='size-'])]:size-5"
    >
      <Icon aria-hidden />
      <span className="max-[359px]:sr-only">{editing ? '완료' : '편집'}</span>
    </Button>
  )
}
