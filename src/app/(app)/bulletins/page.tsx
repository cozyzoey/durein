import type { Metadata } from 'next'
import Link from 'next/link'

import { listBulletins } from '@/entities/bulletin/api/queries'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { createClient } from '@/shared/lib/supabase/server'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '주보' }

export default async function BulletinsPage() {
  const viewer = await getViewer()
  const supabase = await createClient()
  const bulletins = await listBulletins(supabase)
  return (
    <main className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="주보"
        actions={
          viewer.isEditor && (
            <Button asChild className="h-11 text-base">
              <Link href="/bulletins/new">새 주보</Link>
            </Button>
          )
        }
      />
      <ul className="flex flex-col px-4 lg:px-8">
        {bulletins.map((b) => (
          <li key={b.id} className="border-b">
            <Link
              href={b.status === 'published' || !viewer.isEditor ? `/bulletins/${b.date}` : `/bulletins/${b.date}/edit`}
              className="flex min-h-16 items-center justify-between gap-3 py-3"
            >
              <div>
                <div className="text-lg font-semibold">{longKoreanDate(b.date)}</div>
                <div className="text-base text-muted-foreground">{b.issue}호</div>
              </div>
              {viewer.isEditor && (
                <Badge variant={b.status === 'published' ? 'secondary' : 'outline'}>
                  {b.status === 'published' ? '발행됨' : '초안'}
                </Badge>
              )}
            </Link>
          </li>
        ))}
        {bulletins.length === 0 && <li className="py-10 text-center text-base text-muted-foreground">아직 발행된 주보가 없어요.</li>}
      </ul>
    </main>
  )
}
