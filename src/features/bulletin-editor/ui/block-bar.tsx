import { Copy, Download, Pin, PinOff, Trash2 } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { canConvertToText } from '@/entities/bulletin/model/convert'
import { BASE_FONT_PT } from '@/entities/bulletin/model/layout'
import {
  BLOCK_TYPE_LABELS,
  type Block,
  type Frame,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
} from '@/entities/bulletin/model/types'

import { FloatingBar, ToolButton, ToolDivider, ToolLabel, ToolSelect } from './toolbar'

export type BlockBarActions = {
  update: (updater: (block: Block) => Block) => void
  remove: () => void
  duplicate: () => void
  toggleFrame: () => void
  moveTo: (panel: PanelKey) => void
  setFontSize: (size: number | undefined) => void
  setFrame: (frame: Frame) => void
  fitWidth: () => void
  pinBottom: () => void
  fillPanel: () => void
  loadRoster?: () => void
  pickImage: () => void
  convert: () => void
}

export function BlockBar({
  block,
  panel,
  anchor,
  scale,
  loading,
  actions,
}: {
  block: Block
  panel: PanelKey
  anchor: DOMRect
  scale: number
  loading: boolean
  actions: BlockBarActions
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const framed = !!block.frame
  const size = block.font?.size ?? BASE_FONT_PT * scale

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    let top = anchor.top - h - 12
    if (top < 76) top = Math.min(window.innerHeight - h - 8, anchor.bottom + 12)
    setPos({ left: Math.max(8, Math.min(window.innerWidth - w - 8, anchor.left + anchor.width / 2 - w / 2)), top })
  }, [anchor, block])

  return createPortal(
    <FloatingBar
      ref={ref}
      aria-label="블록"
      className="fixed"
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
    >
      <ToolLabel>
        {BLOCK_TYPE_LABELS[block.type]}
        {framed ? ' · 고정 틀' : ''}
      </ToolLabel>
      {block.type === 'roster' && (
        <>
          <ToolSelect
            label="불러올 표"
            value={block.boardId ?? 'serving'}
            options={[
              { value: 'serving', label: '섬김표' },
              { value: 'volunteer', label: '봉사표' },
            ]}
            onChange={(value) =>
              actions.update((b) => (b.type === 'roster' ? { ...b, boardId: value as 'serving' | 'volunteer' } : b))
            }
          />
          {actions.loadRoster && (
            <ToolButton label="표에서 채우기" disabled={loading} onClick={actions.loadRoster}>
              <Download /> {loading ? '불러오는 중' : '채우기'}
            </ToolButton>
          )}
        </>
      )}
      {block.type === 'image' && (
        <>
          <ToolButton label="이미지 바꾸기" onClick={actions.pickImage}>
            {block.src ? '바꾸기' : '이미지 넣기'}
          </ToolButton>
          {(['left', 'center', 'right'] as const).map((align) => (
            <ToolButton
              key={align}
              label={{ left: '왼쪽', center: '가운데', right: '오른쪽' }[align]}
              active={block.align === align}
              onClick={() => actions.update((b) => (b.type === 'image' ? { ...b, align } : b))}
            >
              {{ left: '왼쪽', center: '가운데', right: '오른쪽' }[align]}
            </ToolButton>
          ))}
          <ToolButton
            label="틀을 꽉 채우기"
            active={block.fit === 'cover'}
            onClick={() =>
              actions.update((b) => (b.type === 'image' ? { ...b, fit: b.fit === 'cover' ? 'contain' : 'cover' } : b))
            }
          >
            꽉 채우기
          </ToolButton>
          <ToolButton
            label="설명 넣기·빼기"
            active={block.caption !== ''}
            onClick={() =>
              actions.update((b) => (b.type === 'image' ? { ...b, caption: b.caption ? '' : '설명을 쓰세요' } : b))
            }
          >
            설명
          </ToolButton>
          <ToolButton label="면 전체를 채우기" onClick={actions.fillPanel}>
            면 가득
          </ToolButton>
        </>
      )}
      {block.type === 'text' && (
        <ToolButton
          label="테두리 상자"
          active={block.boxed}
          onClick={() => actions.update((b) => (b.type === 'text' ? { ...b, boxed: !b.boxed } : b))}
        >
          테두리
        </ToolButton>
      )}
      {canConvertToText(block) && (
        <ToolButton label="표·서식을 자유롭게 쓰는 글 블록으로 바꾸기" onClick={actions.convert}>
          자유 블록으로
        </ToolButton>
      )}
      {block.type !== 'image' && block.type !== 'reserved' && (
        <>
          <ToolDivider />
          <ToolButton label="이 블록 글자 작게" onClick={() => actions.setFontSize(Math.max(5, size - 0.5))}>
            가−
          </ToolButton>
          <span className="w-14 text-center text-base font-semibold tabular-nums">{size.toFixed(1)}pt</span>
          <ToolButton label="이 블록 글자 크게" onClick={() => actions.setFontSize(Math.min(40, size + 0.5))}>
            가+
          </ToolButton>
        </>
      )}
      <ToolDivider />
      {framed && (
        <>
          <ToolButton
            label="내용을 틀 아래쪽에 붙이기"
            active={block.frame?.align === 'bottom'}
            onClick={() => actions.setFrame({ ...block.frame!, align: block.frame!.align === 'bottom' ? 'top' : 'bottom' })}
          >
            아래 붙임
          </ToolButton>
          <ToolButton label="여백 폭에 맞추기" onClick={actions.fitWidth}>
            폭 맞춤
          </ToolButton>
          <ToolButton label="아래 여백에 붙이기" onClick={actions.pinBottom}>
            맨 아래로
          </ToolButton>
        </>
      )}
      <ToolButton label={framed ? '흐름에 넣기' : '이 자리에 고정'} onClick={actions.toggleFrame}>
        {framed ? <PinOff /> : <Pin />}
        {framed ? '흐름에 넣기' : '자리 고정'}
      </ToolButton>
      <ToolSelect
        label="다른 면으로 옮기기"
        value=""
        options={[
          { value: '', label: '다른 면으로' },
          ...PANEL_KEYS.filter((key) => key !== panel).map((key) => ({ value: key, label: PANEL_LABELS[key] })),
        ]}
        onChange={(value) => value && actions.moveTo(value as PanelKey)}
      />
      <ToolButton label="복제 (Ctrl+D)" onClick={actions.duplicate}>
        <Copy />
      </ToolButton>
      <ToolButton danger label="삭제 (Delete)" onClick={actions.remove}>
        <Trash2 />
      </ToolButton>
    </FloatingBar>,
    document.body,
  )
}
