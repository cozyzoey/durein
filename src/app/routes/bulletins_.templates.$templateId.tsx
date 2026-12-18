import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { getTemplate } from '@/entities/bulletin/api/queries'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { TemplateEditor } from '@/features/bulletin-template/ui/template-editor'
import { pageHead } from '@/shared/lib/head'
import { DesktopOnly } from '@/shared/ui/desktop-only'

const UUID = /^[0-9a-f-]{36}$/

const loadTemplate = createServerFn()
  .validator((id: string) => String(id))
  .handler(async ({ data: id }) => {
    const { supabase } = await guardPage(`/bulletins/templates/${id}`, 'editor')
    return getTemplate(supabase, id)
  })

export const Route = createFileRoute('/bulletins_/templates/$templateId')({
  loader: async ({ params }) => {
    if (!UUID.test(params.templateId)) throw notFound()
    const template = await loadTemplate({ data: params.templateId })
    if (!template) throw notFound()
    return template
  },
  head: () => pageHead('템플릿 편집'),
  component: TemplatePage,
})

function TemplatePage() {
  const template = Route.useLoaderData()
  return (
    <DesktopOnly backHref="/bulletins/templates">
      <TemplateEditor key={template.id} id={template.id} name={template.name} initialDoc={template.doc} />
    </DesktopOnly>
  )
}
