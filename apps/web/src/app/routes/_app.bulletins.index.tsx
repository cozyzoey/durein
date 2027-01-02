import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useEffect, useState } from 'react'

import { listBulletins } from '@/entities/bulletin/api/queries'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import { canEdit } from '@durein/platform/viewer'
import { guardUnreleased } from '@durein/platform/viewer.server'
import { useViewer } from '@durein/platform/use-viewer'
import { PRIVATE_CACHE } from '@durein/platform/cache'
import { pageHead } from '@durein/platform/head'
import { createClient } from '@durein/platform/supabase/server'
import { AppLink } from '@durein/ui/app-link'
import { Badge } from '@durein/ui/badge'
import { Button } from '@durein/ui/button'
import { PageBody, PageHeader } from '@durein/ui/page-header'

const publishedBulletins = createServerFn().handler(async () => listBulletins(await guardUnreleased()))
const allBulletins = createServerFn().handler(async () => {
  await guardUnreleased()
  return listBulletins(createClient())
})

export const Route = createFileRoute('/_app/bulletins/')({
  loader: () => publishedBulletins(),
  headers: () => ({ 'Cache-Control': PRIVATE_CACHE }),
  head: () => pageHead('주보'),
  component: BulletinsPage,
})

type Bulletins = Awaited<ReturnType<typeof publishedBulletins>>

function BulletinsPage() {
  const published = Route.useLoaderData()
  const { viewer } = useViewer()
  const isEditor = canEdit(viewer, 'bulletin')
  const [all, setAll] = useState<{ for: string; list: Bulletins } | null>(null)

  useEffect(() => {
    if (!isEditor || !viewer.userId) return
    let alive = true
    void allBulletins().then((list) => alive && setAll({ for: viewer.userId!, list }))
    return () => {
      alive = false
    }
  }, [isEditor, viewer.userId, published])

  const bulletins = isEditor && all?.for === viewer.userId ? all.list : published

  return (
    <main className="w-full pb-10">
      <PageHeader
        title="주보"
        actions={
          isEditor && (
            <div className="hidden gap-2 md:flex">
              <Button asChild variant="secondary" className="h-11 text-base">
                <AppLink href="/bulletins/templates">템플릿</AppLink>
              </Button>
              <Button asChild className="h-11 text-base">
                <AppLink href="/bulletins/new">새 주보</AppLink>
              </Button>
            </div>
          )
        }
      />
      <PageBody>
        <ul className="flex max-w-3xl flex-col">
          {bulletins.map((b) => (
            <li key={b.id} className="border-b">
              <AppLink
                href={b.status === 'published' || !isEditor ? `/bulletins/${b.date}` : `/bulletins/${b.date}/edit`}
                className="flex min-h-16 items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="text-lg font-semibold">{longKoreanDate(b.date)}</div>
                  <div className="text-muted-foreground text-base">{b.issue}호</div>
                </div>
                {isEditor && (
                  <Badge variant={b.status === 'published' ? 'secondary' : 'outline'}>
                    {b.status === 'published' ? '발행됨' : '초안'}
                  </Badge>
                )}
              </AppLink>
            </li>
          ))}
          {bulletins.length === 0 && (
            <li className="text-muted-foreground py-10 text-center text-base">아직 발행된 주보가 없어요.</li>
          )}
        </ul>
      </PageBody>
    </main>
  )
}
