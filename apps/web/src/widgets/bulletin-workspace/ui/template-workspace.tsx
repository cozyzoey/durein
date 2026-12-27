import type { BulletinDoc } from '@/entities/bulletin/model/types'
import { BulletinEditor } from '@/features/bulletin-editor/ui/bulletin-editor'
import { StyleChat } from '@/features/bulletin-style/ui/style-chat'
import { saveTemplate } from '@/features/bulletin-template/api/actions'

export function TemplateWorkspace({ id, name, initialDoc }: { id: string; name: string; initialDoc: BulletinDoc }) {
  return (
    <BulletinEditor
      title={name}
      subtitle="템플릿"
      backHref="/bulletins/templates"
      initialDoc={initialDoc}
      save={(doc) => saveTemplate({ data: { id, doc } })}
      imageFolder={`templates/${id}`}
      assistant={(ctx) => <StyleChat {...ctx} />}
    />
  )
}
