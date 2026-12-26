import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { listTemplates } from '@/entities/bulletin/api/queries'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { NewTemplateButton, TemplateList } from '@/features/bulletin-template/ui/template-list'
import { pageHead } from '@/shared/lib/head'
import { DesktopOnly } from '@/shared/ui/desktop-only'
import { PageBody, PageHeader } from '@/shared/ui/page-header'

const loadTemplates = createServerFn().handler(async () => {
  const { supabase } = await guardPage('/bulletins/templates', 'unreleased')
  return listTemplates(supabase)
})

export const Route = createFileRoute('/_app/bulletins/templates/')({
  loader: () => loadTemplates(),
  head: () => pageHead('주보 템플릿'),
  component: TemplatesPage,
})

function TemplatesPage() {
  return (
    <DesktopOnly backHref="/bulletins">
      <main className="w-full">
        <PageHeader
          title="주보 템플릿"
          description="인쇄 용지에 맞춘 배치를 저장해 두고 골라 써요. 내용은 주보마다 따로 넣어요."
          actions={<NewTemplateButton />}
        />
        <PageBody className="pb-10">
          <TemplateList templates={Route.useLoaderData()} />
        </PageBody>
      </main>
    </DesktopOnly>
  )
}
