import { useState, useTransition } from 'react'
import { useRouter } from '@tanstack/react-router'
import { toast } from 'sonner'

import type { BoardId } from '@/entities/duty/model/types'
import { formatDateTime, shortDateWithDay } from '@/shared/lib/dates'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'

import { applyAgent, previewAgent, saveRuleDoc } from '../api/actions'
import type { RulesData } from '../api/load-rules.server'
import { cellKey } from '../model/agent-check'
import { AgentProgress } from './agent-progress'

type Range = { from: string; to: string }
type Preview = Extract<Awaited<ReturnType<typeof previewAgent>>, { ok: true }> & Range & { replace: boolean }

function tableOf(preview: Preview) {
  const flagged = new Map<string, string[]>()
  for (const issue of preview.issues)
    flagged.set(cellKey(issue), [...(flagged.get(cellKey(issue)) ?? []), issue.message])
  return {
    next: new Map(preview.cells.map((c) => [cellKey(c), c.value])),
    current: new Map(preview.current.map((c) => [cellKey(c), c.value])),
    flagged,
  }
}

export function RuleDocWorkspace({
  boardId,
  doc,
  presets,
  autoRedo,
}: RulesData & { boardId: BoardId; autoRedo: boolean }) {
  const router = useRouter()
  const [body, setBody] = useState(doc?.body ?? '')
  const [range, setRange] = useState<Range>(autoRedo ? presets.redo : presets.next)
  const [replace, setReplace] = useState(autoRedo)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [pending, startTransition] = useTransition()
  const [action, setAction] = useState<'save' | 'run' | 'apply'>()
  const dirty = body.trim() !== (doc?.body ?? '').trim()

  const table = preview && tableOf(preview)

  function save() {
    setAction('save')
    startTransition(async () => {
      const result = await saveRuleDoc({ data: { boardId, body } })
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      toast.success(`규칙 v${result.version}로 저장했어요.`)
      await router.invalidate()
    })
  }

  function choose(next: Range, redo: boolean) {
    setRange(next)
    setReplace(redo)
    setPreview(null)
  }

  function run() {
    setAction('run')
    startTransition(async () => {
      const result = await previewAgent({ data: { boardId, ...range, replace } })
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      setPreview({ ...result, ...range, replace })
    })
  }

  function apply() {
    if (!preview) return
    setAction('apply')
    startTransition(async () => {
      const result = await applyAgent({
        data: { boardId, from: preview.from, to: preview.to, replace: preview.replace, cells: preview.cells },
      })
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      toast.success(result.applied ? `${result.applied}칸을 공개 전으로 넣었어요.` : '바뀐 칸이 없어요.')
      setPreview(null)
      await router.invalidate()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Label htmlFor="rule-doc" className="text-lg font-semibold">
            규칙 문서
          </Label>
          {doc && (
            <p className="text-muted-foreground text-base">
              v{doc.version}, {formatDateTime(doc.created_at)}
            </p>
          )}
        </div>
        <p className="text-muted-foreground text-base">
          배정 규칙을 사람에게 설명하듯 적어 주세요. 매주 배치와 아래 미리 보기에서 AI가 이 문서와 담당자 목록, 지난
          배정을 읽고 배정해요. 이름은 가려서 보내요.
        </p>
        <Textarea
          id="rule-doc"
          className="min-h-80 text-base"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={20000}
          placeholder="예: 낮예배 사회는 담당자 목록 순서대로 돌아가요. 사회와 기도는 같은 사람이 맡지 않아요."
        />
        <Button
          className="h-11 self-start text-base"
          onClick={save}
          disabled={pending || !dirty || !body.trim()}
          pending={pending && action === 'save'}
        >
          새 버전으로 저장
        </Button>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">배정 만들기</h2>
        <p className="text-muted-foreground text-base">
          저장한 문서로 만들어요. 적용한 칸은 공개 전으로 들어가니 확인한 뒤 공개해 주세요. 매주 배치가 새로 채우는 주는
          검사를 통과하면 바로 공개돼요.
          {dirty && ' 고친 문서를 쓰려면 먼저 저장해 주세요.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant={replace ? 'outline' : 'default'}
            className="h-11 text-base"
            onClick={() => choose(presets.next, false)}
            disabled={pending}
          >
            빈 주 이어서 채우기
          </Button>
          <Button
            variant={replace ? 'default' : 'outline'}
            className="h-11 text-base"
            onClick={() => choose(presets.redo, true)}
            disabled={pending}
          >
            2주 뒤부터 다시 만들기
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {(['from', 'to'] as const).map((field) => (
            <div key={field} className="flex flex-col gap-1.5">
              <Label htmlFor={`run-${field}`} className="text-base">
                {field === 'from' ? '시작' : '끝'}
              </Label>
              <Input
                id={`run-${field}`}
                type="date"
                className="h-11 text-base"
                value={range[field]}
                onChange={(e) => {
                  setRange((prev) => ({ ...prev, [field]: e.target.value }))
                  setPreview(null)
                }}
              />
            </div>
          ))}
        </div>
        <p className="text-base">
          {replace
            ? '이 기간의 칸을 모두 새로 만들어요. 바뀐 날짜는 공개 전으로 돌아가요.'
            : '이 기간의 빈 칸만 채우고, 채워진 칸은 그대로 둬요.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            className="h-11 text-base"
            onClick={run}
            disabled={pending || !doc}
            pending={pending && action === 'run'}
          >
            미리 보기
          </Button>
          {preview && (
            <Button
              className="h-11 text-base"
              onClick={apply}
              disabled={pending || preview.changed === 0}
              pending={pending && action === 'apply'}
            >
              {preview.changed ? `${preview.changed}칸 적용하기` : '바뀐 칸이 없어요'}
            </Button>
          )}
        </div>

        {pending && action === 'run' && <AgentProgress />}

        {preview && table && (
          <div className="flex flex-col gap-3">
            {preview.issues.length > 0 && (
              <div className="flex flex-col gap-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-base">
                <p className="font-medium">검사에 걸린 칸 {preview.issues.length}개</p>
                <ul className="flex flex-col gap-1">
                  {preview.issues.map((issue, i) => (
                    <li key={i}>
                      {shortDateWithDay(issue.date)} {preview.roles.find((r) => r.id === issue.roleId)?.name}:{' '}
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {preview.notes.length > 0 && (
              <ul className="bg-muted flex flex-col gap-1 rounded-md p-3 text-base">
                {preview.notes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            )}
            <div className="max-h-[70vh] overflow-auto rounded-md border">
              <table className="border-separate border-spacing-0 text-base">
                <thead>
                  <tr>
                    <th className="bg-background sticky top-0 left-0 z-20 min-w-36 border-r border-b px-3 py-2 text-left">
                      역할
                    </th>
                    {preview.dates.map((date) => (
                      <th
                        key={date}
                        className="bg-background sticky top-0 z-10 min-w-24 border-b px-3 py-2 text-left font-medium whitespace-nowrap"
                      >
                        {shortDateWithDay(date)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.roles.map((role) => (
                    <tr key={role.id}>
                      <th className="bg-background sticky left-0 z-10 border-r border-b px-3 py-2 text-left font-medium whitespace-nowrap">
                        {role.group} {role.name}
                      </th>
                      {preview.dates.map((date) => {
                        const key = `${role.id}|${date}`
                        const now = table.current.get(key)
                        const next = preview.replace ? table.next.get(key) : (table.next.get(key) ?? now)
                        const changed = (next ?? '') !== (now ?? '')
                        const flags = table.flagged.get(key)
                        return (
                          <td
                            key={date}
                            title={flags?.join('\n')}
                            className={cn(
                              'border-b px-3 py-2 whitespace-nowrap',
                              changed && 'bg-highlight text-highlight-foreground',
                              flags && 'text-destructive font-semibold',
                            )}
                          >
                            {next ?? ''}
                            {changed && now && <span className="text-muted-foreground block line-through">{now}</span>}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
