import { ArrowLeft, Eye, Redo2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { createBlock, findBlock, insertBlock } from '@/entities/bulletin/model/doc'
import { clampFrame, contentBox, marginsOf, setFrame } from '@/entities/bulletin/model/layout'
import { type BlockType, type BulletinDoc, type PanelKey, SIDES } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { useHistory } from '@/shared/lib/use-history'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { PanelView, PreviewDialog, SheetRoot, sheetClasses, usePanelFill } from '@/widgets/bulletin-sheet'

import { saveTemplate } from '../api/actions'
import { LayoutPanel } from './layout-canvas'
import { BlockInspector, PaperInspector } from './layout-inspector'

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

const SAVE_LABELS: Record<SaveState, string> = {
  saved: '자동 저장됨',
  dirty: '저장 대기',
  saving: '저장 중',
  error: '저장 실패, 다시 시도해요',
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

function useTemplateAutosave(id: string, doc: BulletinDoc) {
  const [state, setState] = useState<SaveState>('saved')
  const saved = useRef(doc)
  const flush = useCallback(async () => {
    if (saved.current === doc) return
    setState('saving')
    try {
      await saveTemplate({ data: { id, doc } })
      saved.current = doc
      setState('saved')
    } catch {
      setState('error')
    }
  }, [id, doc])

  useEffect(() => {
    if (saved.current === doc) return
    setState('dirty')
    const timer = setTimeout(() => void flush(), 1200)
    return () => clearTimeout(timer)
  }, [doc, flush])

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (saved.current !== doc) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [doc])

  return { state, flush }
}

export function TemplateEditor({ id, name, initialDoc }: { id: string; name: string; initialDoc: BulletinDoc }) {
  const { value: doc, set: setDoc, undo, redo } = useHistory(initialDoc)
  const { state, flush } = useTemplateAutosave(id, doc)
  const { issues, rects, register } = usePanelFill(doc)
  const [sideIndex, setSideIndex] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  const side = SIDES[sideIndex]
  const selected = selectedId ? findBlock(doc, selectedId) : null

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void flush()
        return
      }
      if (isTyping(event.target)) return
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (event.key === 'Escape') setSelectedId(null)
      const frame = selected?.block.frame
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }
      const delta = arrows[event.key]
      if (selected && frame && delta) {
        event.preventDefault()
        const step = event.shiftKey ? 5 : 1
        setDoc(
          (d) =>
            setFrame(d, selected.block.id, { ...frame, x: frame.x + delta[0] * step, y: frame.y + delta[1] * step }),
          true,
        )
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flush, undo, redo, selected, setDoc])

  function addBlock(panel: PanelKey, type: BlockType) {
    const block = createBlock(type)
    const box = contentBox(marginsOf(doc))
    const frame = block.frame ?? clampFrame({ x: box.x, y: box.y + box.h / 2 - 15, w: box.w, h: 30, align: 'top' })
    setDoc((d) => insertBlock(d, panel, d.panels[panel].length, { ...block, frame }))
    setSelectedId(block.id)
  }

  function selectSide(index: number) {
    setSideIndex(index)
    setSelectedId(null)
  }

  return (
    <div className="bg-canvas flex min-h-dvh flex-col">
      <header className="bg-canvas/90 sticky top-0 z-30 flex h-15 items-center gap-1 px-6 backdrop-blur-md">
        <Button asChild variant="ghost" size="icon" className="press size-11 rounded-xl" aria-label="템플릿 목록">
          <AppLink href="/bulletins/templates">
            <ArrowLeft className="size-6" />
          </AppLink>
        </Button>
        <div className="mr-auto min-w-0 leading-tight">
          <div className="truncate text-lg font-bold">{name} 템플릿</div>
          <div className={cn('truncate text-base', state === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
            배치만 바꿔요. 내용은 주보 작성에서 고쳐요 · {SAVE_LABELS[state]}
          </div>
        </div>
        <Button variant="ghost" size="icon" className="size-11" onClick={undo} aria-label="되돌리기">
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon" className="size-11" onClick={redo} aria-label="다시 하기">
          <Redo2 />
        </Button>
        <Button variant="secondary" className="press h-11 rounded-xl px-3.5 text-base" onClick={() => setPreview(true)}>
          <Eye /> 미리보기
        </Button>
      </header>

      <div role="tablist" aria-label="면" className="flex gap-2 px-6 pt-1 pb-3">
        {SIDES.map((s, index) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={index === sideIndex}
            onClick={() => selectSide(index)}
            className={cn(
              'press flex h-11 items-center gap-2 rounded-full px-4 text-base font-semibold',
              index === sideIndex
                ? 'bg-primary text-primary-foreground'
                : 'bg-card shadow-[0_1px_2px_rgb(25_31_40/0.06)]',
            )}
          >
            {s.label}
            {s.panels.some((p) => Object.keys(issues[p]).length > 0) && (
              <span className="text-destructive">확인 필요</span>
            )}
          </button>
        ))}
      </div>

      <div className="flex flex-1 items-start gap-6 px-6 pb-10">
        <div className="flex min-w-0 flex-1 gap-4">
          {side.panels.map((panel) => (
            <LayoutPanel
              key={panel}
              panel={panel}
              doc={doc}
              issues={issues[panel]}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onCommit={(blockId, frame) => setDoc((d) => setFrame(d, blockId, frame))}
              onOpen={setSelectedId}
            />
          ))}
        </div>
        <aside className="bg-card sticky top-20 max-h-[calc(100dvh-6rem)] w-80 shrink-0 overflow-y-auto rounded-3xl p-5 shadow-[0_1px_2px_rgb(25_31_40/0.06)]">
          {selected ? (
            <BlockInspector
              doc={doc}
              block={selected.block}
              panel={selected.panel}
              measured={rects[selected.panel][selected.block.id]}
              issue={issues[selected.panel][selected.block.id]}
              update={setDoc}
              onDeselect={() => setSelectedId(null)}
            />
          ) : (
            <PaperInspector doc={doc} panels={side.panels} update={setDoc} onAdd={addBlock} />
          )}
        </aside>
      </div>

      <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px] opacity-0">
        <SheetRoot variant="print" className={sheetClasses.measuring}>
          {SIDES.flatMap((s) => s.panels).map((panel) => (
            <PanelView
              key={panel}
              panelRef={register(panel)}
              blocks={doc.panels[panel]}
              scale={doc.scale[panel]}
              margins={doc.margins}
            />
          ))}
        </SheetRoot>
      </div>

      <PreviewDialog open={preview} onOpenChange={setPreview} doc={doc} />
    </div>
  )
}
