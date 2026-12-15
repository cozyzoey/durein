'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { PANEL_KEYS, type BulletinDoc, type PanelKey } from '@/entities/bulletin/model/types'

export type PanelFill = Record<PanelKey, number>

const EMPTY: PanelFill = { notice: 0, cover: 0, day: 0, pm: 0 }

export function usePanelFill(doc: BulletinDoc) {
  const refs = useRef<Partial<Record<PanelKey, HTMLDivElement | null>>>({})
  const [fill, setFill] = useState<PanelFill>(EMPTY)

  useLayoutEffect(() => {
    let cancelled = false
    function measure() {
      if (cancelled) return
      const next = { ...EMPTY }
      for (const key of PANEL_KEYS) {
        const panel = refs.current[key]
        const inner = panel?.firstElementChild as HTMLElement | null | undefined
        if (!panel || !inner) continue
        const style = getComputedStyle(panel)
        const available = panel.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
        next[key] = available > 0 ? Math.round((inner.offsetHeight / available) * 100) : 0
      }
      setFill(next)
    }
    measure()
    document.fonts?.ready.then(measure)
    return () => {
      cancelled = true
    }
  }, [doc])

  function register(key: PanelKey) {
    return (el: HTMLDivElement | null) => {
      refs.current[key] = el
    }
  }

  return { fill, register }
}
