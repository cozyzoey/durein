import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { primeViewer, refreshViewer } from '@/entities/viewer/model/use-viewer'
import { ROLE_LABELS } from '@/entities/viewer/model/types'
import { claimFirstAdmin } from '@/features/profile/api/actions'
import { DisplayNameForm } from '@/features/profile/ui/display-name-form'
import { pageHead } from '@/shared/lib/head'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { PageBody, PageHeader } from '@/shared/ui/page-header'

const loadMe = createServerFn().handler(async () => {
  const { supabase, viewer } = await guardPage('/me', 'member')
  const { data: hasAdmin } = await supabase.rpc('has_admin')
  return { viewer, hasAdmin: Boolean(hasAdmin) }
})

export const Route = createFileRoute('/_app/me')({
  loader: async () => {
    const data = await loadMe()
    if (typeof window !== 'undefined') primeViewer(data.viewer)
    return data
  },
  head: () => pageHead('내 정보'),
  component: MePage,
})

function MePage() {
  const { viewer, hasAdmin } = Route.useLoaderData()
  const router = useRouter()

  async function claim() {
    await claimFirstAdmin()
    await Promise.all([refreshViewer(), router.invalidate()])
  }

  return (
    <main className="w-full pb-10">
      <PageHeader title="내 정보" description={viewer.email} />
      <PageBody className="flex flex-col gap-6 [&>*]:max-w-xl">
        <div className="flex items-center gap-2 text-base">
          권한 {viewer.role && <Badge variant="secondary">{ROLE_LABELS[viewer.role]}</Badge>}
        </div>
        {viewer.role === 'pending' && (
          <p className="bg-muted rounded-md p-4 text-base leading-relaxed">
            관리자가 승인하면 주보와 섬김표를 고칠 수 있어요. 그 전에도 읽기는 모두 할 수 있어요.
          </p>
        )}
        {!hasAdmin && (
          <form action={claim} className="flex flex-col gap-2 rounded-md border p-4">
            <p className="text-base">아직 관리자가 없어요. 이 계정을 첫 관리자로 정할 수 있어요.</p>
            <Button type="submit" className="h-11 self-start text-base">
              첫 관리자로 시작하기
            </Button>
          </form>
        )}
        <DisplayNameForm initial={viewer.displayName} />
      </PageBody>
    </main>
  )
}
