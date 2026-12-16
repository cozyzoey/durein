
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
      toolbar={({ flush, saveState, placement }) => (
        <PublishButton
          bulletinId={props.bulletinId}
          date={props.date}
          beforePublish={flush}
          disabled={saveState === 'conflict'}
          className={placement === 'bottom' ? 'h-14 w-full rounded-2xl text-[17px] font-bold shadow-[0_8px_20px_rgb(47_98_234/0.28)]' : undefined}
        />
      )}
    />
  )
}
