import { useEffect, useState } from 'react'

import { DOUBLE_TAP_MS } from '@durein/platform/notify'

export function useTapBlock(saving: boolean) {
  const [blocking, setBlocking] = useState(false)

  useEffect(() => {
    if (!blocking || saving) return
    const timer = setTimeout(() => setBlocking(false), DOUBLE_TAP_MS)
    return () => clearTimeout(timer)
  }, [blocking, saving])

  return { blocking, block: () => setBlocking(true) }
}
