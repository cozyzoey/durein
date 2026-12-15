'use client'

import type { BulletinDoc } from '@/entities/bulletin/model/types'
import { BulletinEditor } from '@/features/bulletin-editor/ui/bulletin-editor'
import { PublishButton } from '@/features/bulletin-publish/ui/publish-button'

export function BulletinWorkspace(props: {
  bulletinId: string
  date: string
  issue: string
  initialDoc: BulletinDoc
  initialRevision: number
}) {
  return (
    <BulletinEditor
      {...props}
      toolbar={({ flush, saveState }) => (
        <PublishButton
          bulletinId={props.bulletinId}
          date={props.date}
          beforePublish={flush}
          disabled={saveState === 'conflict'}
        />
      )}
    />
  )
}
