import { ArrowLeft, FileDown, Redo2, Undo2 } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { toOrderBlock, toTextBlock } from '@/entities/bulletin/model/convert'
import {
  createBlock,
  duplicateBlock,
  findBlock,
  insertBlock,
  moveBlock,
  removeBlock,
  shiftBlock,
  updateBlock,
} from '@/entities/bulletin/model/doc'
import type { MeasuredLayout } from '@/entities/bulletin/model/style'
import {
  type Block,
  type BlockType,
  type BulletinDoc,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
  SIDES,
} from '@/entities/bulletin/model/types'
import { useHistory } from '@/shared/lib/use-history'
import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'
import { Button } from '@durein/ui/button'
import { PanelView, SheetRoot, sheetClasses, usePanelFill } from '@/widgets/bulletin-sheet'

import { type SaveDoc, type SaveState, useAutosave } from '../model/use-autosave'
import { type BlockActions, type FormFocus, PanelForm } from './block-form'
import { PaperMenu } from './paper-menu'
import { SplitHandle } from './split-handle'
import { PreviewPane } from './preview-pane'

const SAVE_LABELS: Record<SaveState, string> = {
  saved: '자동 저장됨',
  dirty: '저장 대기',
  saving: '저장 중',
  error: '저장 실패, 다시 시도해요',
  conflict: '다른 곳에서 먼저 저장했어요. 새로고침하세요',
}

export type EditorToolbarContext = {
  flush: () => Promise<void>
  saveState: SaveState
  doc: BulletinDoc
  replaceDoc: (doc: BulletinDoc) => void
}

export type EditorAssistantContext = {
  doc: BulletinDoc
  measured: MeasuredLayout
  setDoc: (updater: (doc: BulletinDoc) => BulletinDoc) => void
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

function sideOf(panel: PanelKey) {
  return SIDES.findIndex((side) => (side.panels as readonly PanelKey[]).includes(panel))
}

export function BulletinEditor({
  title,
  subtitle,
  backHref,
  initialDoc,
  save,
  imageFolder,
  rosterDate,
  printHref,
  toolbar,
  assistant,
}: {
  title: string
  subtitle: string
  backHref: string
  initialDoc: BulletinDoc
  save: SaveDoc
  imageFolder: string
  rosterDate?: string
  printHref?: string
  toolbar?: (ctx: EditorToolbarContext) => ReactNode
  assistant?: (ctx: EditorAssistantContext) => ReactNode
}) {
  const { value: doc, set: setDoc, undo, redo } = useHistory(initialDoc)
  const { state: saveState, flush } = useAutosave(doc, save)
  const { fill, issues, rects, register } = usePanelFill(doc)
  const [sideIndex, setSideIndex] = useState(1)
  const [focus, setFocus] = useState<FormFocus>(null)
  const split = useRef<HTMLDivElement>(null)
  const switched = useRef(new Map<string, { from: Block; to: Block }>())
  const [view, setView] = useState<'form' | 'preview'>('form')
  const side = SIDES[sideIndex]
  const [previewPick, setPreviewPick] = useState<PanelKey>('day')
  const previewPanel = (side.panels as readonly PanelKey[]).includes(previewPick) ? previewPick : side.panels[0]

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (mod && key === 's') {
        event.preventDefault()
        void flush()
        return
      }
      if (isTyping(event.target)) return
      if (mod && (key === 'z' || key === 'y')) {
        event.preventDefault()
        if (key === 'y' || event.shiftKey) redo()
        else undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flush, undo, redo])

  function replaceDoc(next: BulletinDoc) {
    setDoc(() => next)
    setFocus(null)
  }

  function addBlock(panel: PanelKey, index: number, type: BlockType) {
    const block = createBlock(type)
    setDoc((d) => insertBlock(d, panel, index, block))
    setFocus((f) => ({ id: block.id, at: (f?.at ?? 0) + 1 }))
  }

  function actionsFor(block: Block): BlockActions {
    return {
      change: (next) => setDoc((d) => updateBlock(d, next), true),
      shift: (delta) => setDoc((d) => shiftBlock(d, block.id, delta)),
      moveTo: (panel) => {
        setDoc((d) => moveBlock(d, block.id, { panel, index: d.panels[panel].filter((b) => !b.frame).length }))
        setSideIndex(sideOf(panel))
        toast.success(`${PANEL_LABELS[panel]} 면으로 옮겼어요`)
      },
      addBelow: (type) => {
        const found = findBlock(doc, block.id)
        if (found) addBlock(found.panel, found.index + 1, type)
      },
      duplicate: () => setDoc((d) => duplicateBlock(d, block.id)),
      convert: () => {
        const next = toTextBlock(block)
        if (!next) return
        setDoc((d) => updateBlock(d, { ...next, id: block.id }))
        toast.success('자유 텍스트로 바꿨어요. 휴대폰 주보에서는 인쇄면처럼 보여요.')
      },
      switchOrderKind: () => {
        const memo = switched.current.get(block.id)
        const restored = memo && memo.to === block ? memo.from : null
        const converted =
          block.type === 'order' ? toTextBlock(block) : block.type === 'text' ? toOrderBlock(block) : null
        const next = restored ?? (converted && { ...converted, id: block.id })
        if (!next) return
        switched.current.set(block.id, { from: block, to: next })
        setDoc((d) => updateBlock(d, next))
        if (!restored && block.type === 'text')
          toast('글자 서식은 순서표로 옮기지 않아요. 자유 서식을 다시 고르면 원래대로 돌아와요.')
      },
      remove: () => {
        setDoc((d) => removeBlock(d, block.id))
        toast('블록을 지웠어요', { action: { label: '되돌리기', onClick: undo } })
      },
    }
  }

  function locate(id: string) {
    const found = findBlock(doc, id)
    if (found) setPreviewPick(found.panel)
    setFocus((f) => ({ id, at: (f?.at ?? 0) + 1 }))
    setView('form')
  }

  const measured: MeasuredLayout = {
    fill,
    heights: Object.fromEntries(
      PANEL_KEYS.flatMap((panel) => Object.entries(rects[panel]).map(([id, r]) => [id, Math.round(r.h * 10) / 10])),
    ),
  }

  const sideTabs = (
    <div role="tablist" aria-label="면" className="flex gap-6">
      {SIDES.map((x, index) => {
        const warn = x.panels.some((p) => fill[p] > 100 || Object.keys(issues[p]).length > 0)
        return (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={index === sideIndex}
            onClick={() => setSideIndex(index)}
            className={cn(
              'relative h-12 border-b-2 text-base font-bold whitespace-nowrap transition-colors',
              index === sideIndex ? 'border-foreground text-foreground' : 'text-muted-foreground border-transparent',
            )}
          >
            {x.label}
            <span className="ml-1.5 font-medium max-sm:hidden">{x.panels.map((p) => PANEL_LABELS[p]).join('·')}</span>
            {warn && (
              <span aria-label="넘침" className="bg-destructive absolute top-2 -right-2.5 size-2 rounded-full" />
            )}
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="bg-background flex h-dvh flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-1.5 px-3 py-2 lg:px-4">
        <Button asChild variant="ghost" size="icon" className="press size-11 rounded-xl" aria-label="목록으로">
          <AppLink href={backHref}>
            <ArrowLeft className="size-6" />
          </AppLink>
        </Button>
        <div className="mr-auto min-w-0 leading-tight">
          <div className="truncate text-lg font-bold">{title}</div>
          <div
            className={cn(
              'truncate text-base',
              saveState === 'conflict' || saveState === 'error' ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {subtitle} · {SAVE_LABELS[saveState]}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          onClick={undo}
          aria-label="되돌리기"
          title="되돌리기 (Ctrl+Z)"
        >
          <Undo2 />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          onClick={redo}
          aria-label="다시 하기"
          title="다시 하기 (Ctrl+Shift+Z)"
        >
          <Redo2 />
        </Button>
        {toolbar?.({ flush, saveState, doc, replaceDoc })}
      </header>

      <div className="flex shrink-0 gap-2 px-3 pb-2 lg:hidden">
        <div role="tablist" aria-label="보기" className="bg-muted flex flex-1 gap-1 rounded-2xl p-1">
          {(['form', 'preview'] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={cn(
                'h-11 flex-1 rounded-xl text-base font-bold',
                view === key ? 'bg-card shadow-[0_1px_2px_rgb(25_31_40/0.1)]' : 'text-muted-foreground',
              )}
            >
              {key === 'form' ? '입력' : '미리보기'}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={split}
        className="flex min-h-0 flex-1 data-[resizing]:cursor-col-resize data-[resizing]:select-none lg:grid lg:[grid-template-columns:clamp(360px,var(--form-w,50%),calc(100%_-_400px))_minmax(0,1fr)]"
      >
        <main
          aria-label="입력"
          className={cn('min-h-0 flex-1 overflow-y-auto pb-24', view !== 'form' && 'max-lg:hidden')}
        >
          <div className="bg-background/95 sticky top-0 z-30 px-4 backdrop-blur lg:px-10">{sideTabs}</div>
          <div className="mx-auto flex max-w-3xl flex-col gap-16 px-4 pt-6 lg:px-10">
            {side.panels.map((panel) => (
              <PanelForm
                key={panel}
                panel={panel}
                blocks={doc.panels[panel]}
                fill={fill[panel]}
                issueCount={Object.keys(issues[panel]).length}
                focus={focus}
                onAdd={(type) => addBlock(panel, doc.panels[panel].filter((b) => !b.frame).length, type)}
                onReorder={(activeId, overId) =>
                  setDoc((d) =>
                    moveBlock(d, activeId, { panel, index: d.panels[panel].findIndex((b) => b.id === overId) }),
                  )
                }
                actionsFor={actionsFor}
                rosterDate={rosterDate}
                imageFolder={imageFolder}
              />
            ))}
          </div>
        </main>

        <section
          aria-label="미리보기"
          className={cn(
            'relative flex min-h-0 min-w-0 flex-1 flex-col border-l-0 lg:border-l',
            view !== 'preview' && 'max-lg:hidden',
          )}
        >
          <SplitHandle container={split} />
          <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-2 lg:px-4">
            <div role="tablist" aria-label="미리볼 면" className="mr-auto flex gap-1 max-sm:basis-full">
              {SIDES.flatMap((x) => x.panels).map((panel) => (
                <button
                  key={panel}
                  type="button"
                  role="tab"
                  aria-selected={panel === previewPanel}
                  onClick={() => {
                    setPreviewPick(panel)
                    setSideIndex(sideOf(panel))
                  }}
                  className={cn(
                    'relative h-11 rounded-full px-3.5 text-base font-semibold whitespace-nowrap transition-colors max-sm:flex-1 max-sm:px-2',
                    panel === previewPanel ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  {PANEL_LABELS[panel]}
                  {(fill[panel] > 100 || Object.keys(issues[panel]).length > 0) && (
                    <span
                      aria-label="확인 필요"
                      className="bg-destructive absolute top-2 right-1.5 size-2 rounded-full"
                    />
                  )}
                </button>
              ))}
            </div>
            <PaperMenu doc={doc} panels={side.panels} update={setDoc} />
            {printHref && (
              <Button asChild variant="secondary" className="press h-11 rounded-xl px-3.5 text-base">
                <a href={printHref} target="_blank" rel="noreferrer" onClick={() => void flush()}>
                  <FileDown /> 인쇄·PDF
                </a>
              </Button>
            )}
          </div>
          <PreviewPane
            doc={doc}
            panels={[previewPanel]}
            fill={fill}
            issues={issues}
            selectedId={focus?.id ?? null}
            onLocate={locate}
          />
          {assistant && (
            <div className="flex max-h-[45%] min-h-0 shrink-0 flex-col border-t">
              {assistant({ doc, measured, setDoc })}
            </div>
          )}
        </section>
      </div>

      <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px] opacity-0">
        <SheetRoot variant="print" className={sheetClasses.measuring}>
          <div className="flex flex-col">
            {PANEL_KEYS.map((panel) => (
              <PanelView
                key={panel}
                panelRef={register(panel)}
                blocks={doc.panels[panel]}
                scale={doc.scale[panel]}
                margins={doc.margins}
              />
            ))}
          </div>
        </SheetRoot>
      </div>
    </div>
  )
}
