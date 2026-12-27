import { useLayoutEffect, useRef, useState } from 'react'

import { overlaps } from '@/entities/bulletin/model/layout'
import { PANEL_KEYS, type BulletinDoc, type PanelKey } from '@/entities/bulletin/model/types'
import { type MeasuredBlock, measureBlocks } from './measure'

export type PanelFill = Record<PanelKey, number>
export type BlockIssue = 'overset' | 'overlap'
export type PanelIssues = Record<PanelKey, Record<string, BlockIssue>>

const EMPTY: PanelFill = { notice: 0, cover: 0, day: 0, pm: 0 }
const NO_ISSUES: PanelIssues = { notice: {}, cover: {}, day: {}, pm: {} }

export type PanelRects = Record<PanelKey, Record<string, MeasuredBlock>>

function findIssues(measured: Record<string, MeasuredBlock>) {
  const blocks = Object.entries(measured)
  const issues: Record<string, BlockIssue> = {}
  for (const [id, rect] of blocks) if (rect.overset) issues[id] = 'overset'
  blocks.forEach(([idA, a], i) => {
    for (const [idB, b] of blocks.slice(i + 1)) {
      if (!a.framed && !b.framed) continue
      if (!overlaps(a, b)) continue
      issues[idA] ??= 'overlap'
      issues[idB] ??= 'overlap'
    }
  })
  return issues
}

export function usePanelFill(doc: BulletinDoc) {
  const refs = useRef<Partial<Record<PanelKey, HTMLDivElement | null>>>({})
  const [fill, setFill] = useState<PanelFill>(EMPTY)
  const [issues, setIssues] = useState<PanelIssues>(NO_ISSUES)
  const [rects, setRects] = useState<PanelRects>({ notice: {}, cover: {}, day: {}, pm: {} })

  useLayoutEffect(() => {
    let cancelled = false
    function measure() {
      if (cancelled) return
      const next = { ...EMPTY }
      const nextIssues: PanelIssues = { notice: {}, cover: {}, day: {}, pm: {} }
      const nextRects: PanelRects = { notice: {}, cover: {}, day: {}, pm: {} }
      for (const key of PANEL_KEYS) {
        const panel = refs.current[key]
        const inner = panel?.firstElementChild as HTMLElement | null | undefined
        if (!panel || !inner) continue
        const style = getComputedStyle(panel)
        const available = panel.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
        next[key] = available > 0 ? Math.round((inner.offsetHeight / available) * 100) : 0
        nextRects[key] = measureBlocks(panel)
        nextIssues[key] = findIssues(nextRects[key])
      }
      setFill(next)
      setIssues(nextIssues)
      setRects(nextRects)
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

  return { fill, issues, rects, register }
}
