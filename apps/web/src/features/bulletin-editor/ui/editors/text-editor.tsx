import type { Editor } from '@tiptap/react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Image,
  Italic,
  List,
  ListOrdered,
  Table2,
  Underline,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { toast } from 'sonner'

import { type Align, FONT_STEPS, TEXT_COLORS, type TableBox, type TableLines } from '@/entities/bulletin/model/rich'
import type { RichNode, TextBlock } from '@/entities/bulletin/model/types'
import { Label } from '@durein/ui/label'
import { Switch } from '@durein/ui/switch'

import { pickImageFile, uploadImage } from '../../api/upload-image'
import {
  activeAlign,
  fontStep,
  insertImage,
  insertTable,
  setAlign,
  setTableStyle,
  stepFont,
  toggleHang,
  toggleIndent,
} from '../../model/rich-commands'
import { richExtensions } from '../../model/rich-extensions'
import { ToolButton, ToolDivider, ToolLabel, ToolSelect } from '../toolbar'
import s from './text-editor.module.css'

const ALIGN_BUTTONS: { value: Align; label: string; icon: ReactNode }[] = [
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

const COLOR_OPTIONS = TEXT_COLORS.map((color) => ({ value: color.value, label: `글자색 ${color.label}` }))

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

export function TextEditor({
  block,
  onChange,
  imageFolder,
}: {
  block: TextBlock
  onChange: (block: TextBlock) => void
  imageFolder: string
}) {
  const emitted = useRef(block.content)
  const latest = useRef({ block, onChange })
  const editorRef = useRef<Editor | null>(null)
  useEffect(() => {
    latest.current = { block, onChange }
  })

  const editor = useEditor({
    immediatelyRender: false,
    extensions: richExtensions('내용을 입력하세요'),
    content: block.content,
    editorProps: {
      attributes: { class: s.content, 'aria-label': '글 내용' },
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
      latest.current.onChange({ ...latest.current.block, content: json })
    },
  })

  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  useEffect(() => {
    if (!editor || block.content === emitted.current) return
    emitted.current = block.content
    editor.commands.setContent(block.content, { emitUpdate: false })
  }, [block.content, editor])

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

  async function addImage() {
    if (!editor) return
    const file = await pickImageFile()
    if (file) await insertImageFiles(editor, [file], imageFolder)
  }

  const chain = () => editor!.chain().focus()

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-card overflow-hidden rounded-xl shadow-[0_1px_2px_rgb(25_31_40/0.06)]">
        {editor && (
          <div
            role="toolbar"
            aria-label="글 서식"
            className="bg-muted/60 flex flex-wrap items-center gap-0.5 border-b p-1"
            onMouseDown={(event) => {
              if (!(event.target as HTMLElement).closest('select,input')) event.preventDefault()
            }}
          >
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
            <ToolSelect
              label="글자색"
              value={state?.color ?? '#141414'}
              options={COLOR_OPTIONS}
              onChange={(value) => (value === '#141414' ? chain().unsetColor().run() : chain().setColor(value).run())}
            />
            <ToolDivider />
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
            <ToolDivider />
            <ToolButton label="표 넣기" onClick={() => insertTable(editor)}>
              <Table2 /> 표
            </ToolButton>
            <ToolButton label="이미지 넣기" onClick={() => void addImage()}>
              <Image /> 이미지
            </ToolButton>
          </div>
        )}
        {state?.table && (
          <div
            role="toolbar"
            aria-label="표"
            className="bg-highlight/60 flex flex-wrap items-center gap-0.5 border-b p-1"
            onMouseDown={(event) => {
              if (!(event.target as HTMLElement).closest('select,input')) event.preventDefault()
            }}
          >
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
            <ToolButton label="고른 칸 합치기" disabled={!state.canMerge} onClick={() => chain().mergeCells().run()}>
              합치기
            </ToolButton>
            <ToolButton label="칸 나누기" disabled={!state.canSplit} onClick={() => chain().splitCell().run()}>
              나누기
            </ToolButton>
            <ToolButton label="머리 칸 켜기·끄기" onClick={() => chain().toggleHeaderCell().run()}>
              머리 칸
            </ToolButton>
            <ToolSelect
              label="선 모양"
              value={state.lines}
              options={LINE_OPTIONS}
              onChange={(value) => setTableStyle(editor!, { lines: value as TableLines })}
            />
            <ToolSelect
              label="표 배경"
              value={state.box}
              options={BOX_OPTIONS}
              onChange={(value) => setTableStyle(editor!, { box: value as TableBox })}
            />
            <ToolButton danger label="이 행 삭제" onClick={() => chain().deleteRow().run()}>
              행 삭제
            </ToolButton>
            <ToolButton danger label="이 열 삭제" onClick={() => chain().deleteColumn().run()}>
              열 삭제
            </ToolButton>
            <ToolButton danger label="표 삭제" onClick={() => chain().deleteTable().run()}>
              표 삭제
            </ToolButton>
          </div>
        )}
        {state?.image && (
          <div
            role="toolbar"
            aria-label="이미지"
            className="bg-highlight/60 flex flex-wrap items-center gap-0.5 border-b p-1"
            onMouseDown={(event) => {
              if (!(event.target as HTMLElement).closest('select,input')) event.preventDefault()
            }}
          >
            <ToolLabel>이미지</ToolLabel>
            {(['left', 'center', 'right'] as const).map((align) => (
              <ToolButton
                key={align}
                label={`${align === 'left' ? '왼쪽' : align === 'center' ? '가운데' : '오른쪽'}에 두기`}
                active={state.imageAlign === align}
                onClick={() => chain().updateAttributes('image', { align }).run()}
              >
                {align === 'left' ? '왼쪽' : align === 'center' ? '가운데' : '오른쪽'}
              </ToolButton>
            ))}
            <label className="flex h-11 items-center gap-2 px-2 text-base font-semibold">
              너비
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={state.imageWidth}
                onChange={(event) =>
                  chain()
                    .updateAttributes('image', { width: Number(event.target.value) })
                    .run()
                }
                className="w-28"
              />
              <span className="w-12 text-right tabular-nums">{state.imageWidth}%</span>
            </label>
            <ToolButton danger label="이미지 삭제" onClick={() => chain().deleteSelection().run()}>
              삭제
            </ToolButton>
          </div>
        )}
        <EditorContent editor={editor} className={s.surface} />
      </div>
      <div className="flex items-center gap-3">
        <Switch
          id={`boxed-${block.id}`}
          checked={block.boxed}
          onCheckedChange={(value) => onChange({ ...block, boxed: value })}
        />
        <Label htmlFor={`boxed-${block.id}`} className="text-base">
          테두리 상자
        </Label>
      </div>
    </div>
  )
}
