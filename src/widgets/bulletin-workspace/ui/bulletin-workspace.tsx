import type { BulletinDoc } from '@/entities/bulletin/model/types'
import { BulletinEditor } from '@/features/bulletin-editor/ui/bulletin-editor'
import { PublishButton } from '@/features/bulletin-publish/ui/publish-button'
import { ApplyTemplateMenu, type TemplateSummary } from '@/features/bulletin-template/ui/apply-template-menu'

export function BulletinWorkspace({
  templates,
  ...props
}: {
  bulletinId: string
  date: string
  issue: string
  initialDoc: BulletinDoc
  initialRevision: number
  templates: TemplateSummary[]
}) {
  return (
    <BulletinEditor
      {...props}
      toolbar={({ flush, saveState, doc, replaceDoc }) => (
        <>
          <ApplyTemplateMenu templates={templates} date={props.date} doc={doc} onApply={replaceDoc} />
          <PublishButton
            bulletinId={props.bulletinId}
            date={props.date}
            beforePublish={flush}
            disabled={saveState === 'conflict'}
          />
        </>
      )}
    />
  )
}
