import { useState } from 'react'

import { koreanDateLabel } from '@/entities/bulletin/model/issue'
import type { BulletinDoc } from '@/entities/bulletin/model/types'
import { draftSaver } from '@/features/bulletin-editor/api/save-draft'
import { BulletinEditor } from '@/features/bulletin-editor/ui/bulletin-editor'
import { StyleChat } from '@/features/bulletin-style/ui/style-chat'
import { PublishButton } from '@/features/bulletin-publish/ui/publish-button'
import { TemplateMenu, type TemplateSummary } from '@/features/bulletin-template/ui/template-menu'

export function BulletinWorkspace({
  bulletinId,
  date,
  issue,
  initialDoc,
  initialRevision,
  templates,
}: {
  bulletinId: string
  date: string
  issue: string
  initialDoc: BulletinDoc
  initialRevision: number
  templates: TemplateSummary[]
}) {
  const [save] = useState(() => draftSaver(bulletinId, initialRevision))
  return (
    <BulletinEditor
      title={`${koreanDateLabel(date)} 주보`}
      subtitle={`${issue}호`}
      backHref="/bulletins"
      initialDoc={initialDoc}
      save={save}
      imageFolder={bulletinId}
      rosterDate={date}
      printHref={`/print/draft/${bulletinId}`}
      assistant={(ctx) => <StyleChat {...ctx} />}
      toolbar={({ flush, saveState, doc, replaceDoc }) => (
        <>
          <TemplateMenu templates={templates} date={date} doc={doc} onApply={replaceDoc} />
          <PublishButton
            bulletinId={bulletinId}
            date={date}
            beforePublish={flush}
            disabled={saveState === 'conflict'}
          />
        </>
      )}
    />
  )
}
