import { LayoutTemplate } from 'lucide-react'
import { useTransition } from 'react'
import { toast } from 'sonner'

import { applyTemplate } from '@/entities/bulletin/model/template'
import type { BulletinDoc, BulletinTemplate } from '@/entities/bulletin/model/types'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

import { loadTemplateDoc } from '../api/actions'

export type TemplateSummary = Pick<BulletinTemplate, 'id' | 'name'>

export function ApplyTemplateMenu({
  templates,
  date,
  doc,
  onApply,
}: {
  templates: TemplateSummary[]
  date: string
  doc: BulletinDoc
  onApply: (doc: BulletinDoc) => void
}) {
  const [pending, start] = useTransition()

  function apply(template: TemplateSummary) {
    start(async () => {
      try {
        const layout = await loadTemplateDoc({ data: template.id })
        onApply(applyTemplate(layout, doc, date))
        toast.success(`'${template.name}' 배치를 적용했어요. Ctrl+Z로 되돌려요.`)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '적용하지 못했어요.')
      }
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" className="press h-11 rounded-xl px-3.5 text-base" disabled={pending}>
          <LayoutTemplate /> 템플릿
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
        {templates.map((template) => (
          <DropdownMenuItem key={template.id} onSelect={() => apply(template)}>
            {template.name} 적용
          </DropdownMenuItem>
        ))}
        {templates.length === 0 && (
          <div className="text-muted-foreground px-2 py-2 text-base">저장한 템플릿이 없어요</div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <AppLink href="/bulletins/templates">템플릿 관리</AppLink>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
