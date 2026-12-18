import { Copy, Minus, Plus, Trash2 } from 'lucide-react'
import { useId } from 'react'

import {
  BASE_FONT_PT,
  fitContentWidth,
  frameOf,
  marginsOf,
  PAPER_MARGINS,
  pinToBottom,
  type Rect,
  setFont,
  setFrame,
  setMargins,
} from '@/entities/bulletin/model/layout'
import { duplicateBlock, moveBlock, removeBlock, setScale } from '@/entities/bulletin/model/doc'
import {
  type Block,
  BLOCK_TYPE_LABELS,
  type BlockType,
  type BulletinDoc,
  type Font,
  type Frame,
  type Margins,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
} from '@/entities/bulletin/model/types'
import { Button } from '@/shared/ui/button'
import { ChoiceTabs } from '@/shared/ui/choice-tabs'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Switch } from '@/shared/ui/switch'
import type { BlockIssue } from '@/widgets/bulletin-sheet'

import { AddBlockMenu, CONTENT_BLOCK_TYPES } from '@/entities/bulletin/ui/add-block-menu'

type Update = (updater: (doc: BulletinDoc) => BulletinDoc, coalesce?: boolean) => void

const ISSUE_TEXT: Record<BlockIssue, string> = {
  overset: '내용이 칸보다 길어서 잘려요. 칸을 키우거나 글자를 줄이세요.',
  overlap: '다른 블록이나 용지 인쇄 영역과 겹쳐요.',
}

function NumberField({
  label,
  value,
  onChange,
  step = 0.5,
  placeholder,
}: {
  label: string
  value: number | undefined
  onChange: (value: number | undefined) => void
  step?: number
  placeholder?: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-muted-foreground text-base">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => {
          const next = e.target.value === '' ? undefined : Number(e.target.value)
          if (next === undefined || Number.isFinite(next)) onChange(next)
        }}
        className="h-11 text-base tabular-nums"
      />
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-base font-bold">{title}</h3>
      {children}
    </section>
  )
}

export function PaperInspector({
  doc,
  panels,
  update,
  onAdd,
}: {
  doc: BulletinDoc
  panels: readonly PanelKey[]
  update: Update
  onAdd: (panel: PanelKey, type: BlockType) => void
}) {
  const margins = marginsOf(doc)
  function setMargin(key: keyof Margins, value: number | undefined) {
    update((d) => setMargins(d, { ...marginsOf(d), [key]: value ?? 0 }), true)
  }
  return (
    <div className="flex flex-col gap-5">
      <Section title="용지 여백 (mm)">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="위" value={margins.top} onChange={(v) => setMargin('top', v)} />
          <NumberField label="아래" value={margins.bottom} onChange={(v) => setMargin('bottom', v)} />
          <NumberField label="왼쪽" value={margins.left} onChange={(v) => setMargin('left', v)} />
          <NumberField label="오른쪽" value={margins.right} onChange={(v) => setMargin('right', v)} />
        </div>
        <p className="text-muted-foreground text-base">네 면에 똑같이 적용돼요. 파란 점선이 여백이에요.</p>
        <Button
          variant="outline"
          className="h-11 text-base"
          onClick={() => update((d) => setMargins(d, PAPER_MARGINS))}
        >
          용지 기본값으로
        </Button>
      </Section>
      <Section title="면 글자 배율">
        {panels.map((panel) => (
          <div key={panel} className="flex items-center justify-between gap-2">
            <span className="text-base">{PANEL_LABELS[panel]}</span>
            <div className="flex items-center rounded-xl border">
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label="줄이기"
                onClick={() => update((d) => setScale(d, panel, d.scale[panel] - 0.05))}
              >
                <Minus />
              </Button>
              <span className="w-14 text-center text-base tabular-nums">{Math.round(doc.scale[panel] * 100)}%</span>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label="키우기"
                onClick={() => update((d) => setScale(d, panel, d.scale[panel] + 0.05))}
              >
                <Plus />
              </Button>
            </div>
          </div>
        ))}
      </Section>
      <Section title="블록 추가">
        {panels.map((panel) => (
          <AddBlockMenu
            key={panel}
            types={['reserved', ...CONTENT_BLOCK_TYPES]}
            onPick={(type) => onAdd(panel, type)}
            trigger={
              <Button variant="outline" className="h-11 justify-start text-base">
                <Plus /> {PANEL_LABELS[panel]}에 추가
              </Button>
            }
          />
        ))}
      </Section>
      <p className="text-muted-foreground text-base">
        블록을 끌어 옮기고 모서리로 크기를 바꿔요. 다른 블록과 여백에 자석처럼 붙고, Alt를 누르고 끌면 자유롭게
        움직여요. 화살표는 1mm, Shift와 함께 5mm씩 옮겨요.
      </p>
    </div>
  )
}

export function BlockInspector({
  doc,
  block,
  panel,
  measured,
  issue,
  update,
  onDeselect,
}: {
  doc: BulletinDoc
  block: Block
  panel: PanelKey
  measured: (Rect & { contentH: number }) | undefined
  issue: BlockIssue | undefined
  update: Update
  onDeselect: () => void
}) {
  const margins = marginsOf(doc)
  const frame = block.frame
  const baseSize = Math.round(BASE_FONT_PT * doc.scale[panel] * 10) / 10

  function patchFrame(patch: Partial<Frame>, coalesce = true) {
    if (!frame) return
    update((d) => setFrame(d, block.id, { ...frame, ...patch }), coalesce)
  }

  function toggleFrame(on: boolean) {
    if (on && measured) update((d) => setFrame(d, block.id, frameOf(measured)))
    if (!on) update((d) => setFrame(d, block.id, undefined))
  }

  function fitHeight() {
    if (!frame || !measured) return
    const h = Math.ceil(measured.contentH * 10) / 10
    patchFrame({ h, y: frame.align === 'bottom' ? frame.y + frame.h - h : frame.y }, false)
  }

  function patchFont(font: Font) {
    update((d) => setFont(d, block.id, font), true)
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-lg font-bold">{BLOCK_TYPE_LABELS[block.type]}</div>
        <div className="text-muted-foreground text-base">{PANEL_LABELS[panel]} 면</div>
        {issue && (
          <p className="bg-destructive/10 text-destructive mt-2 rounded-md px-3 py-2 text-base">{ISSUE_TEXT[issue]}</p>
        )}
      </div>

      <Section title="위치">
        {block.type !== 'reserved' && (
          <label className="flex min-h-11 items-center justify-between gap-3 text-base">
            고정 칸으로 두기
            <Switch checked={!!frame} onCheckedChange={toggleFrame} disabled={!frame && !measured} />
          </label>
        )}
        {!frame && (
          <p className="text-muted-foreground text-base">
            위에서부터 차례로 쌓이는 블록이에요. 순서와 내용은 주보 작성에서 정하고, 여기서는 글자만 정해요. 끌어서
            옮기면 고정 칸이 돼요.
          </p>
        )}
        {frame && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="왼쪽 X" value={frame.x} onChange={(v) => patchFrame({ x: v ?? 0 })} />
              <NumberField label="위 Y" value={frame.y} onChange={(v) => patchFrame({ y: v ?? 0 })} />
              <NumberField label="너비" value={frame.w} onChange={(v) => patchFrame({ w: v ?? 0 })} />
              <NumberField label="높이" value={frame.h} onChange={(v) => patchFrame({ h: v ?? 0 })} />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-base">내용 붙이기</span>
              <ChoiceTabs
                items={[
                  { key: 'top', label: '위로' },
                  { key: 'bottom', label: '아래로' },
                ]}
                value={frame.align}
                onChange={(align) => patchFrame({ align }, false)}
              />
            </div>
            <div className="grid gap-2">
              <Button
                variant="outline"
                className="h-11 text-base"
                onClick={() => update((d) => setFrame(d, block.id, pinToBottom(frame, margins)))}
              >
                아래 여백에 붙이기
              </Button>
              <Button
                variant="outline"
                className="h-11 text-base"
                onClick={() => update((d) => setFrame(d, block.id, fitContentWidth(frame, margins)))}
              >
                여백 폭에 맞추기
              </Button>
              <Button variant="outline" className="h-11 text-base" onClick={fitHeight} disabled={!measured}>
                내용 높이에 맞추기
              </Button>
            </div>
          </>
        )}
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-base">면</span>
          <div className="grid grid-cols-2 gap-1">
            {PANEL_KEYS.map((key) => (
              <Button
                key={key}
                variant={key === panel ? 'default' : 'outline'}
                className="h-11 text-base"
                onClick={() =>
                  key !== panel && update((d) => moveBlock(d, block.id, { panel: key, index: d.panels[key].length }))
                }
              >
                {PANEL_LABELS[key]}
              </Button>
            ))}
          </div>
        </div>
      </Section>

      {block.type !== 'reserved' && (
        <Section title="글자">
          <NumberField
            label="크기 (pt)"
            value={block.font?.size}
            placeholder={`기본 ${baseSize}`}
            onChange={(size) => patchFont({ size: size && size >= 5 && size <= 40 ? size : undefined })}
          />
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground text-base">굵기</span>
            <ChoiceTabs
              items={[
                { key: 'base', label: '기본' },
                { key: '500', label: '중간' },
                { key: '700', label: '굵게' },
              ]}
              value={block.font?.weight ? (String(block.font.weight) as '500' | '700') : 'base'}
              onChange={(key) => patchFont({ weight: key === 'base' ? undefined : (Number(key) as 500 | 700) })}
            />
          </div>
        </Section>
      )}

      <div className="grid grid-cols-2 gap-2 border-t pt-4">
        <Button variant="outline" className="h-11 text-base" onClick={() => update((d) => duplicateBlock(d, block.id))}>
          <Copy /> 복제
        </Button>
        <Button
          variant="outline"
          className="text-destructive h-11 text-base"
          onClick={() => {
            update((d) => removeBlock(d, block.id))
            onDeselect()
          }}
        >
          <Trash2 /> 삭제
        </Button>
      </div>
    </div>
  )
}
