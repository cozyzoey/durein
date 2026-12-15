import type { Metadata } from 'next'
import Link from 'next/link'

import { getViewer } from '@/entities/viewer/api/get-viewer'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '설정' }

export default async function SettingsPage() {
  const viewer = await getViewer()
  const items = [
    { href: '/settings/duty-pools', title: '섬김별 후보 풀', description: '역할마다 맡을 수 있는 사람·팀' },
    { href: '/roster/serving/rules', title: '섬김표 배정 규칙', description: '규칙 저장, 기간 채우기 미리보기' },
    { href: '/roster/volunteer/rules', title: '봉사표 배정 규칙', description: '순환 순서, 매달 마지막 주 노방전도 등' },
    { href: '/people/units', title: '팀·부서', description: '이름 변경, 구성원, 합치기' },
    ...(viewer.isAdmin
      ? [
          { href: '/settings/members', title: '계정과 권한', description: '편집 권한 승인' },
          { href: '/settings/feedback', title: '받은 의견', description: '의견 상태와 메모' },
        ]
      : []),
  ]
  return (
    <main className="mx-auto w-full max-w-3xl">
      <PageHeader title="설정" />
      <ul className="flex flex-col px-4 lg:px-8">
        {items.map((item) => (
          <li key={item.href} className="border-b">
            <Link href={item.href} className="flex min-h-16 flex-col justify-center py-3">
              <span className="text-lg font-semibold">{item.title}</span>
              <span className="text-base text-muted-foreground">{item.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
