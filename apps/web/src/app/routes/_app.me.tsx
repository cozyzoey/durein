import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@durein/platform/viewer.server'
import { primeViewer } from '@durein/platform/use-viewer'
import { ROLE_LABELS } from '@durein/platform/viewer'
import { DisplayNameForm } from '@/features/profile/ui/display-name-form'
import { pageHead } from '@durein/platform/head'
import { Badge } from '@durein/ui/badge'
import { PageBody, PageHeader } from '@durein/ui/page-header'

const loadMe = createServerFn().handler(async () => {
  const { viewer } = await guardPage('/me', 'member')
  return { viewer }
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
  const { viewer } = Route.useLoaderData()

  return (
    <main className="w-full pb-10">
      <PageHeader title="내 정보" description={viewer.email} />
      <PageBody className="flex flex-col gap-6 [&>*]:max-w-xl">
        <div className="flex items-center gap-2 text-base">
          권한 {viewer.role && <Badge variant="secondary">{ROLE_LABELS[viewer.role]}</Badge>}
        </div>
        {viewer.role === 'pending' && (
          <p className="bg-muted rounded-md p-4 text-base leading-relaxed">
            관리자가 승인하면 섬김표를 고칠 수 있어요. 그 전에도 읽기는 모두 할 수 있어요.
          </p>
        )}
        <DisplayNameForm initial={viewer.displayName} />
      </PageBody>
    </main>
  )
}
