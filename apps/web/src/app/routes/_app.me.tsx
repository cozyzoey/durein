import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@durein/platform/viewer.server'
import { primeViewer } from '@durein/platform/use-viewer'
import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'
import { DisplayNameForm } from '@/features/profile/ui/display-name-form'
import { describeRoles } from '@/shared/config/features'
import { pageHead } from '@durein/platform/head'
import { Badge } from '@durein/ui/badge'
import { PageBody, PageHeader } from '@durein/ui/page-header'

const ROLE_NOTES: Partial<Record<AppRole, string>> = {
  pending: '관리자가 계정을 확인하고 있어요. 섬김표와 봉사표는 지금도 볼 수 있어요.',
  reader: '섬김표와 봉사표를 보고 내 이름을 찾을 수 있어요. 고치기는 편집자가 해요.',
  rejected: '승인되지 않은 계정이에요. 섬김표와 봉사표는 로그인하지 않은 때와 똑같이 볼 수 있어요.',
}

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
  const roles = describeRoles(viewer.moduleRoles)
  const note = viewer.role && roles.length === 0 && ROLE_NOTES[viewer.role]

  return (
    <main className="w-full pb-10">
      <PageHeader title="내 정보" description={viewer.email} />
      <PageBody className="flex flex-col gap-6 [&>*]:max-w-xl">
        <div className="flex flex-wrap items-center gap-2 text-base">
          권한
          {roles.map((role) => (
            <Badge key={role} variant="secondary" className="text-base">
              {role}
            </Badge>
          ))}
          {roles.length === 0 && viewer.role && <Badge variant="secondary">{ROLE_LABELS[viewer.role]}</Badge>}
        </div>
        {note && <p className="bg-muted rounded-md p-4 text-base leading-relaxed break-keep">{note}</p>}
        {viewer.role !== 'rejected' && <DisplayNameForm initial={viewer.displayName} />}
      </PageBody>
    </main>
  )
}
