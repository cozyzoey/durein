import Link from 'next/link'
import { redirect } from 'next/navigation'

import { getViewer } from '@/entities/viewer/api/get-viewer'
import { PageHeader } from '@/shared/ui/page-header'

export default async function PeopleLayout({ children }: LayoutProps<'/people'>) {
  const viewer = await getViewer()
  if (!viewer.isEditor) redirect('/me')
  return (
    <main className="mx-auto w-full max-w-4xl pb-10">
      <PageHeader
        title="사람·팀"
        actions={
          <nav className="flex gap-2">
            <Link href="/people" className="flex h-11 items-center rounded-full border px-4 text-base">
              사람
            </Link>
            <Link href="/people/units" className="flex h-11 items-center rounded-full border px-4 text-base">
              팀·부서
            </Link>
          </nav>
        }
      />
      <div className="px-4 lg:px-8">{children}</div>
    </main>
  )
}
