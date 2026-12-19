import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { pageHead } from '@/shared/lib/head'
import { AppLink } from '@/shared/ui/app-link'
import { PageBody, PageHeader } from '@/shared/ui/page-header'

const loadSettings = createServerFn().handler(async () => {
  const { viewer } = await guardPage('/settings', 'editor')
  return { isAdmin: viewer.isAdmin }
})

export const Route = createFileRoute('/_app/settings/')({
  loader: () => loadSettings(),
  head: () => pageHead('설정'),
  component: SettingsPage,
})

function SettingsPage() {
  const { isAdmin } = Route.useLoaderData()
  const items = [
    { href: '/settings/duty-pools', title: '섬김 담당자', description: '섬김표 역할마다 맡을 수 있는 사람·팀' },
    { href: '/roster/serving/rules', title: '섬김표 배정 규칙', description: '규칙 저장, 기간 채우기 미리보기' },
    {
      href: '/roster/volunteer/rules',
      title: '봉사표 배정 규칙',
      description: '순환 순서, 매달 마지막 주 노방전도 등',
    },
    { href: '/people/units', title: '팀·부서', description: '이름 변경, 구성원, 합치기' },
    ...(isAdmin
      ? [
          { href: '/settings/members', title: '계정과 권한', description: '편집 권한 승인' },
          { href: '/settings/feedback', title: '받은 의견', description: '의견 상태와 메모' },
        ]
      : []),
  ]
  return (
    <main className="w-full pb-10">
      <PageHeader title="설정" />
      <PageBody>
        <ul className="flex max-w-3xl flex-col">
          {items.map((item) => (
            <li key={item.href} className="border-b">
              <AppLink href={item.href} className="flex min-h-16 flex-col justify-center py-3">
                <span className="text-lg font-semibold">{item.title}</span>
                <span className="text-muted-foreground text-base">{item.description}</span>
              </AppLink>
            </li>
          ))}
        </ul>
      </PageBody>
    </main>
  )
}
