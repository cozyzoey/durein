import type { Editor } from '@tiptap/react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  List,
  ListOrdered,
  Underline,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'

import {
  type Align,
  FONT_STEPS,
  TEXT_COLORS,
  type TableBox,
  type TableLines,
} from '@/entities/bulletin/model/rich'
import type { RichNode } from '@/entities/bulletin/model/types'

import { uploadImage } from '../api/upload-image'
import {
  activeAlign,
  fontStep,
  insertImage,
  setAlign,
  setTableStyle,
  stepFont,
  toggleHang,
  toggleIndent,
} from '../model/rich-commands'
import { richExtensions } from '../model/rich-extensions'
import { FloatingBar, ToolButton, ToolDivider, ToolLabel, ToolSelect } from './toolbar'

const ALIGN_BUTTONS: { value: Align; label: string; icon: React.ReactNode }[] = [
  { value: 'left', label: '왼쪽 정렬', icon: <AlignLeft /> },
  { value: 'center', label: '가운데 정렬', icon: <AlignCenter /> },
  { value: 'right', label: '오른쪽 정렬', icon: <AlignRight /> },
  { value: 'justify', label: '양쪽 정렬', icon: <AlignJustify /> },
]

const LINE_OPTIONS: { value: TableLines; label: string }[] = [
  { value: 'grid', label: '모든 선' },
  { value: 'rows', label: '가로·세로 진한 선' },
  { value: 'dotted', label: '점선 밑줄' },
  { value: 'none', label: '선 없음' },
]

const BOX_OPTIONS: { value: TableBox; label: string }[] = [
  { value: 'none', label: '배경 없음' },
  { value: 'round', label: '둥근 회색 상자' },
  { value: 'border', label: '테두리 상자' },
]

export type SlashRequest = { rect: DOMRect; editor: Editor }

function tableElement(editor: Editor) {
  const { from } = editor.state.selection
  const dom = editor.view.domAtPos(from).node
  const el = dom instanceof HTMLElement ? dom : dom.parentElement
  return el?.closest('table') ?? null
}

async function insertImageFiles(editor: Editor, files: File[], folder: string) {
  for (const file of files) {
    try {
      insertImage(editor, await uploadImage(file, folder))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '이미지를 넣지 못했어요.')
    }
  }
}

function imageFiles(list: FileList | null | undefined) {
  return Array.from(list ?? []).filter((file) => file.type.startsWith('image/'))
}

function focused(view: { hasFocus: () => boolean }, element: HTMLElement) {
  return view.hasFocus() || element.contains(document.activeElement)
}

export function RichBlock({
  content,
  onChange,
  onSlash,
  onFocus,
  imageFolder,
}: {
  content: RichNode
  onChange: (content: RichNode) => void
  onSlash: (request: SlashRequest) => void
  onFocus?: () => void
  imageFolder: string
}) {
  const emitted = useRef(content)
  const handlers = useRef({ onChange, onSlash, onFocus })
  const editorRef = useRef<Editor | null>(null)
  useEffect(() => {
    handlers.current = { onChange, onSlash, onFocus }
  })

  const editor = useEditor({
    immediatelyRender: false,
    extensions: richExtensions('글을 쓰거나 / 를 눌러 표·이미지·블록 추가'),
    content,
    editorProps: {
      attributes: { class: 'outline-none', 'aria-label': '글 블록' },
      handleKeyDown(view, event) {
        if (event.key !== '/' || event.isComposing || event.metaKey || event.ctrlKey) return false
        const { $from, empty } = view.state.selection
        if (!empty || $from.parent.textContent.length > 0) return false
        const at = view.coordsAtPos($from.pos)
        handlers.current.onSlash({
          rect: new DOMRect(at.left, at.top, 1, at.bottom - at.top),
          editor: editorRef.current!,
        })
        return true
      },
      handlePaste(_view, event) {
        const files = imageFiles(event.clipboardData?.files)
        if (!files.length || !editorRef.current) return false
        void insertImageFiles(editorRef.current, files, imageFolder)
        return true
      },
      handleDrop(_view, event) {
        const files = imageFiles((event as DragEvent).dataTransfer?.files)
        if (!files.length || !editorRef.current) return false
        void insertImageFiles(editorRef.current, files, imageFolder)
        return true
      },
    },
    onUpdate({ editor: instance }) {
      const json = instance.getJSON() as RichNode
      emitted.current = json
      handlers.current.onChange(json)
    },
    onFocus() {
      handlers.current.onFocus?.()
    },
  })
  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  useEffect(() => {
    if (!editor || content === emitted.current) return
    emitted.current = content
    editor.commands.setContent(content, { emitUpdate: false })
  }, [content, editor])

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            underline: e.isActive('underline'),
            label: e.isActive('label'),
            bullet: e.isActive('bulletList'),
            ordered: e.isActive('orderedList'),
            align: activeAlign(e),
            indent: !!(e.getAttributes('paragraph').indent ?? e.getAttributes('heading').indent),
            hang: !!(e.getAttributes('paragraph').hang ?? e.getAttributes('heading').hang),
            step: fontStep(e),
            color: (e.getAttributes('textStyle').color as string | undefined) ?? '#141414',
            table: e.isActive('table'),
            lines: (e.getAttributes('table').lines as TableLines | undefined) ?? 'grid',
            box: (e.getAttributes('table').box as TableBox | undefined) ?? 'none',
            image: e.isActive('image'),
            imageWidth: Number(e.getAttributes('image').width) || 100,
            imageAlign: (e.getAttributes('image').align as string | undefined) ?? 'center',
            canMerge: e.can().mergeCells(),
            canSplit: e.can().splitCell(),
          }
        : null,
  })

  if (!editor) return <div className="min-h-[1.5em]" />

  const chain = () => editor.chain().focus()

  return (
    <>
      <EditorContent editor={editor} />
      <BubbleMenu
        className="z-50"
        editor={editor}
        pluginKey="formatMenu"
        appendTo={() => document.body}
        options={{ placement: 'top', offset: 10 }}
        shouldShow={({ editor: e, state: s, view, element }) => focused(view, element) && e.isEditable && !s.selection.empty && !e.isActive('image')}
      >
        <FloatingBar aria-label="글자 서식" className="max-w-[min(500px,calc(100vw-16px))]">
          <ToolButton label="굵게 (Ctrl+B)" active={state?.bold} onClick={() => chain().toggleBold().run()}>
            <Bold />
          </ToolButton>
          <ToolButton label="기울임 (Ctrl+I)" active={state?.italic} onClick={() => chain().toggleItalic().run()}>
            <Italic />
          </ToolButton>
          <ToolButton label="밑줄 (Ctrl+U)" active={state?.underline} onClick={() => chain().toggleUnderline().run()}>
            <Underline />
          </ToolButton>
          <ToolButton label="검은 둥근 라벨" active={state?.label} onClick={() => chain().toggleMark('label').run()}>
            라벨
          </ToolButton>
          <ToolDivider />
          <ToolButton label="글자 작게" disabled={state?.step === 0} onClick={() => stepFont(editor, -1)}>
            가−
          </ToolButton>
          <ToolButton
            label="글자 크게"
            disabled={state?.step === FONT_STEPS.length - 1}
            onClick={() => stepFont(editor, 1)}
          >
            가+
          </ToolButton>
          {TEXT_COLORS.map((color) => (
            <ToolButton
              key={color.value}
              label={`${color.label} 글자`}
              active={state?.color === color.value}
              onClick={() =>
                color.value === '#141414' ? chain().unsetColor().run() : chain().setColor(color.value).run()
              }
            >
              <span className="size-5 rounded-full ring-1 ring-black/10" style={{ background: color.value }} />
            </ToolButton>
          ))}
          <span aria-hidden className="basis-full" />
          {ALIGN_BUTTONS.map((button) => (
            <ToolButton
              key={button.value}
              label={button.label}
              active={state?.align === button.value}
              onClick={() => setAlign(editor, button.value)}
            >
              {button.icon}
            </ToolButton>
          ))}
          <ToolButton
            label="배분 정렬 (글자 사이를 고르게)"
            active={state?.align === 'distribute'}
            onClick={() => setAlign(editor, 'distribute')}
          >
            배분
          </ToolButton>
          <ToolDivider />
          <ToolButton label="첫 줄 들여쓰기" active={state?.indent} onClick={() => toggleIndent(editor)}>
            들여
          </ToolButton>
          <ToolButton label="내어쓰기 (둘째 줄부터 들어감)" active={state?.hang} onClick={() => toggleHang(editor)}>
            내어
          </ToolButton>
          <ToolButton label="번호 목록" active={state?.ordered} onClick={() => chain().toggleOrderedList().run()}>
            <ListOrdered />
          </ToolButton>
          <ToolButton label="글머리 목록" active={state?.bullet} onClick={() => chain().toggleBulletList().run()}>
            <List />
          </ToolButton>
        </FloatingBar>
      </BubbleMenu>
      <BubbleMenu
        className="z-50"
        editor={editor}
        pluginKey="tableMenu"
        appendTo={() => document.body}
        options={{ placement: 'top', offset: 10 }}
        getReferencedVirtualElement={() => {
          const table = tableElement(editor)
          return table ? { getBoundingClientRect: () => table.getBoundingClientRect() } : null
        }}
        shouldShow={({ editor: e, state: s, view, element }) => focused(view, element) && e.isEditable && e.isActive('table') && s.selection.empty}
      >
        <FloatingBar aria-label="표">
          <ToolLabel>표</ToolLabel>
          <ToolButton label="위에 행 추가" onClick={() => chain().addRowBefore().run()}>
            위 행
          </ToolButton>
          <ToolButton label="아래에 행 추가" onClick={() => chain().addRowAfter().run()}>
            아래 행
          </ToolButton>
          <ToolButton label="왼쪽에 열 추가" onClick={() => chain().addColumnBefore().run()}>
            왼쪽 열
          </ToolButton>
          <ToolButton label="오른쪽에 열 추가" onClick={() => chain().addColumnAfter().run()}>
            오른쪽 열
          </ToolButton>
          <ToolDivider />
          <ToolButton label="머리 칸 켜기·끄기" onClick={() => chain().toggleHeaderCell().run()}>
            머리 칸
          </ToolButton>
          <ToolSelect
            label="선 모양"
            value={state?.lines ?? 'grid'}
            options={LINE_OPTIONS}
            onChange={(value) => setTableStyle(editor, { lines: value as TableLines })}
          />
          <ToolSelect
            label="표 배경"
            value={state?.box ?? 'none'}
            options={BOX_OPTIONS}
            onChange={(value) => setTableStyle(editor, { box: value as TableBox })}
          />
          <ToolDivider />
          <ToolButton danger label="이 행 삭제" onClick={() => chain().deleteRow().run()}>
            행 삭제
          </ToolButton>
          <ToolButton danger label="이 열 삭제" onClick={() => chain().deleteColumn().run()}>
            열 삭제
          </ToolButton>
          <ToolButton danger label="표 삭제" onClick={() => chain().deleteTable().run()}>
            표 삭제
          </ToolButton>
        </FloatingBar>
      </BubbleMenu>
      <BubbleMenu
        className="z-50"
        editor={editor}
        pluginKey="cellMenu"
        appendTo={() => document.body}
        options={{ placement: 'bottom', offset: 10 }}
        shouldShow={({ editor: e, state: s, view, element }) =>
          focused(view, element) &&
          e.isEditable && e.isActive('table') && !s.selection.empty && (e.can().mergeCells() || e.can().splitCell())
        }
      >
        <FloatingBar aria-label="칸">
          <ToolButton label="고른 칸 합치기" disabled={!state?.canMerge} onClick={() => chain().mergeCells().run()}>
            칸 합치기
          </ToolButton>
          <ToolButton label="칸 나누기" disabled={!state?.canSplit} onClick={() => chain().splitCell().run()}>
            칸 나누기
          </ToolButton>
        </FloatingBar>
      </BubbleMenu>
      <BubbleMenu
        className="z-50"
        editor={editor}
        pluginKey="imageMenu"
        appendTo={() => document.body}
        options={{ placement: 'top', offset: 10 }}
        shouldShow={({ editor: e, view, element }) => focused(view, element) && e.isEditable && e.isActive('image')}
      >
        <FloatingBar aria-label="이미지">
          <ToolLabel>이미지</ToolLabel>
          {(['left', 'center', 'right'] as const).map((align) => (
            <ToolButton
              key={align}
              label={{ left: '왼쪽', center: '가운데', right: '오른쪽' }[align]}
              active={state?.imageAlign === align}
              onClick={() => chain().updateAttributes('image', { align }).run()}
            >
              {{ left: '왼쪽', center: '가운데', right: '오른쪽' }[align]}
            </ToolButton>
          ))}
          <ToolDivider />
          <label className="flex h-11 items-center gap-2 px-2 text-base font-semibold">
            너비
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={state?.imageWidth ?? 100}
              onChange={(event) => chain().updateAttributes('image', { width: Number(event.target.value) }).run()}
              className="w-28"
            />
            <span className="w-12 text-right tabular-nums">{state?.imageWidth ?? 100}%</span>
          </label>
          <ToolDivider />
          <ToolButton danger label="이미지 삭제" onClick={() => chain().deleteSelection().run()}>
            삭제
          </ToolButton>
        </FloatingBar>
      </BubbleMenu>
    </>
  )
}
