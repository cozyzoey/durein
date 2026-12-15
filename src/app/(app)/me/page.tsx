import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getViewer } from '@/entities/viewer/api/get-viewer'
import { ROLE_LABELS } from '@/entities/viewer/model/types'
import { claimFirstAdmin } from '@/features/profile/api/actions'
import { DisplayNameForm } from '@/features/profile/ui/display-name-form'
import { createClient } from '@/shared/lib/supabase/server'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '내 정보' }

export default async function MePage() {
  const viewer = await getViewer()
  if (!viewer.userId) redirect('/login?next=/me')
  const supabase = await createClient()
  const { data: hasAdmin } = await supabase.rpc('has_admin')
  return (
    <main className="mx-auto w-full max-w-xl">
      <PageHeader title="내 정보" description={viewer.email} />
      <div className="flex flex-col gap-6 px-4 lg:px-8">
        <div className="flex items-center gap-2 text-base">
          권한 {viewer.role && <Badge variant="secondary">{ROLE_LABELS[viewer.role]}</Badge>}
        </div>
        {viewer.role === 'pending' && (
          <p className="rounded-md bg-muted p-4 text-base leading-relaxed">
            관리자가 승인하면 주보와 섬김표를 고칠 수 있어요. 그 전에도 읽기는 모두 할 수 있어요.
          </p>
        )}
        {!hasAdmin && (
          <form action={claimFirstAdmin} className="flex flex-col gap-2 rounded-md border p-4">
            <p className="text-base">아직 관리자가 없어요. 이 계정을 첫 관리자로 정할 수 있어요.</p>
            <Button type="submit" className="h-11 self-start text-base">
              첫 관리자로 시작하기
            </Button>
          </form>
        )}
        <DisplayNameForm initial={viewer.displayName} />
      </div>
    </main>
  )
}
