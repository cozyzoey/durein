import TextAlign from '@tiptap/extension-text-align'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { AlignCenter, AlignLeft, AlignRight, Bold, Heading2, Italic, List, ListOrdered, Underline } from 'lucide-react'
import type { ReactNode } from 'react'

import type { RichNode, TextBlock } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { Label } from '@/shared/ui/label'
import { Switch } from '@/shared/ui/switch'

export function TextEditor({ block, onChange }: { block: TextBlock; onChange: (b: TextBlock) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        link: false,
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: block.content,
    editorProps: {
      attributes: {
        class:
          'min-h-32 rounded-md border bg-background p-3 text-base outline-none focus:ring-2 focus:ring-ring [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold',
        'aria-label': '자유 텍스트',
      },
    },
    onUpdate({ editor: instance }) {
      onChange({ ...block, content: instance.getJSON() as RichNode })
    },
  })

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            underline: e.isActive('underline'),
            h2: e.isActive('heading', { level: 2 }),
            bullet: e.isActive('bulletList'),
            ordered: e.isActive('orderedList'),
            left: e.isActive({ textAlign: 'left' }),
            center: e.isActive({ textAlign: 'center' }),
            right: e.isActive({ textAlign: 'right' }),
          }
        : null,
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1" role="toolbar" aria-label="서식">
        <Tool label="굵게" active={state?.bold} onClick={() => editor?.chain().focus().toggleBold().run()}>
          <Bold />
        </Tool>
        <Tool label="기울임" active={state?.italic} onClick={() => editor?.chain().focus().toggleItalic().run()}>
          <Italic />
        </Tool>
        <Tool label="밑줄" active={state?.underline} onClick={() => editor?.chain().focus().toggleUnderline().run()}>
          <Underline />
        </Tool>
        <Tool
          label="큰 제목"
          active={state?.h2}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 />
        </Tool>
        <Tool
          label="글머리 목록"
          active={state?.bullet}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List />
        </Tool>
        <Tool
          label="번호 목록"
          active={state?.ordered}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered />
        </Tool>
        <Tool label="왼쪽 정렬" active={state?.left} onClick={() => editor?.chain().focus().setTextAlign('left').run()}>
          <AlignLeft />
        </Tool>
        <Tool
          label="가운데 정렬"
          active={state?.center}
          onClick={() => editor?.chain().focus().setTextAlign('center').run()}
        >
          <AlignCenter />
        </Tool>
        <Tool
          label="오른쪽 정렬"
          active={state?.right}
          onClick={() => editor?.chain().focus().setTextAlign('right').run()}
        >
          <AlignRight />
        </Tool>
      </div>
      <EditorContent editor={editor} />
      <div className="flex items-center gap-3">
        <Switch
          id={`boxed-${block.id}`}
          checked={block.boxed}
          onCheckedChange={(v) => onChange({ ...block, boxed: v })}
        />
        <Label htmlFor={`boxed-${block.id}`} className="text-base">
          테두리 상자
        </Label>
      </div>
    </div>
  )
}

function Tool({
  label,
  active,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={!!active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'text-muted-foreground hover:bg-accent flex size-11 items-center justify-center rounded-md [&_svg]:size-5 max-md:[&_svg]:size-6',
        active && 'bg-accent text-foreground',
      )}
    >
      {children}
    </button>
  )
}
