import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { toast } from 'sonner'

import type { BoardId, DutyRole } from '@/entities/duty/model/types'
import { type RoleRule, type RuleSpec, ruleSpecSchema, SPEC_VERSION } from '@/entities/rule-spec/model/schema'
import { formatDateTime, shortDateWithDay } from '@/shared/lib/dates'
import type { JsonValue } from '@/shared/lib/json'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Switch } from '@/shared/ui/switch'
import { Textarea } from '@/shared/ui/textarea'

import { applyRun, previewDraft, saveSpec } from '../api/actions'
import type { RuleDraftState } from './rule-assistant-sheet'
import { type Adoption, RuleChat } from './rule-chat'

export type SavedSpec = {
  id: string
  name: string
  version: number
  spec: JsonValue
  created_at: string
}

export type Presets = { next: { from: string; to: string }; redo: { from: string; to: string } }

type Preview = Extract<Awaited<ReturnType<typeof previewDraft>>, { ok: true }> & { key: string }

const METHOD_LABELS: Record<RoleRule['method'], string> = {
  manual: '직접 입력',
  rotation: '순서대로 돌아가기',
  balanced: '고르게 나누기',
  fixed: '항상 같은 사람',
  derived: '다른 역할 따라가기',
}

const LAST_SUNDAY = 'FREQ=MONTHLY;BYDAY=-1SU'

const selectClass =
  'border-input bg-background h-11 w-full rounded-md border px-3 text-base focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none'

function defaultRule(roleId: string): RoleRule {
  return {
    roleId,
    method: 'manual',
    pool: { kind: 'candidates' },
    minGapWeeks: 0,
    calendarRules: [],
    allowSameDayWith: [],
    oncePerMonth: [],
    skipLunarHolidays: false,
  }
}

function normalize(spec: unknown, roles: DutyRole[]): RuleSpec {
  const parsed = ruleSpecSchema.safeParse(spec)
  const existing = parsed.success
    ? parsed.data
    : { specVersion: SPEC_VERSION, roles: [], exceptions: [], apart: [], together: [] }
  const active = new Set(roles.map((role) => role.id))
  const kept = existing.roles.filter((r) => active.has(r.roleId))
  const known = new Set(kept.map((r) => r.roleId))
  return {
    ...existing,
    specVersion: SPEC_VERSION,
    roles: [...kept, ...roles.filter((role) => !known.has(role.id)).map((role) => defaultRule(role.id))],
  }
}

export function RuleWorkspace({
  boardId,
  roles,
  specs,
  defaultFrom,
  defaultTo,
  presets,
  autoRedo = false,
}: {
  boardId: BoardId
  roles: DutyRole[]
  specs: SavedSpec[]
  defaultFrom: string
  defaultTo: string
  presets: Presets
  autoRedo?: boolean
}) {
  const router = useRouter()
  const scheduled = useMemo(() => roles.filter((r) => r.scheduled && !r.valid_to), [roles])
  const roleName = useMemo(() => new Map(roles.map((r) => [r.id, `${r.group_name} ${r.name}`])), [roles])
  const incoming = useRouterState({ select: (s) => (s.location.state as RuleDraftState).ruleDraft })
  const [specId, setSpecId] = useState(specs[0]?.id ?? '')
  const [name, setName] = useState(specs[0]?.name ?? '기본 규칙')
  const [spec, setSpec] = useState<RuleSpec>(() => normalize(incoming?.spec ?? specs[0]?.spec, scheduled))
  const [jsonMode, setJsonMode] = useState(false)
  const [json, setJson] = useState('')
  const [from, setFrom] = useState(autoRedo ? presets.redo.from : defaultFrom)
  const [to, setTo] = useState(autoRedo ? presets.redo.to : defaultTo)
  const [seed, setSeed] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [aiNote, setAiNote] = useState<{ prompt: string; summary: string } | null>(
    incoming ? { prompt: incoming.prompt, summary: incoming.summary } : null,
  )
  const [pending, startTransition] = useTransition()

  function selectSpec(id: string) {
    const found = specs.find((s) => s.id === id)
    setSpecId(id)
    setPreview(null)
    setAiNote(null)
    if (found) {
      setName(found.name)
      setSpec(normalize(found.spec, scheduled))
    }
  }

  function updateRule(roleId: string, patch: Partial<RoleRule>) {
    setSpec((prev) => ({ ...prev, roles: prev.roles.map((r) => (r.roleId === roleId ? { ...r, ...patch } : r)) }))
  }

  function toggleJson(next: boolean) {
    if (next) setJson(JSON.stringify(spec, null, 2))
    else {
      try {
        setSpec(normalize(JSON.parse(json), scheduled))
      } catch {
        toast.error('JSON 형식이 맞지 않아요.')
        return
      }
    }
    setJsonMode(next)
  }

  function currentSpec(): unknown {
    if (!jsonMode) return spec
    try {
      return JSON.parse(json)
    } catch {
      return null
    }
  }

  function save() {
    startTransition(async () => {
      const result = await saveSpec({
        data: {
          boardId,
          name,
          spec: currentSpec(),
          validFrom: from,
          prompt: aiNote?.prompt,
          aiSummary: aiNote?.summary,
        },
      })
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      toast.success(`${name} v${result.version}로 저장했어요.`)
      setSpecId(result.id)
      setAiNote(null)
      router.invalidate()
    })
  }

  function runPreview(draft: unknown = currentSpec(), range = { from, to }) {
    const key = JSON.stringify(draft)
    startTransition(async () => {
      const result = await previewDraft({ data: { boardId, spec: draft, from: range.from, to: range.to, seed } })
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      setPreview({ ...result, key })
      setSeed(result.seed)
    })
  }

  useEffect(() => {
    if (!autoRedo) return
    runPreview(currentSpec(), presets.redo)
    document.getElementById('rule-preview')?.scrollIntoView({ behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function choosePreset(range: { from: string; to: string }) {
    setFrom(range.from)
    setTo(range.to)
    runPreview(currentSpec(), range)
  }

  function adopt({ spec: proposed, summary, prompt }: Adoption) {
    const next = normalize(proposed, scheduled)
    setSpec(next)
    setJsonMode(false)
    setAiNote({ prompt, summary })
    runPreview(next)
    document.getElementById('rule-preview')?.scrollIntoView({ behavior: 'smooth' })
  }

  function apply() {
    startTransition(async () => {
      const result = await applyRun({ data: { specId, from, to, seed } })
      setConfirmOpen(false)
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      toast.success(result.applied ? `${result.applied}칸을 바꿨어요.` : '바뀐 칸이 없어요.')
      setPreview(null)
      router.invalidate()
    })
  }

  function buildDiff() {
    if (!preview) return null
    const published = new Set(preview.published)
    const current = new Map(preview.current.map((c) => [`${c.role_id}|${c.date}`, c.value]))
    const next = new Map(preview.table.map((c) => [`${c.roleId}|${c.date}`, c.value]))
    let changes = preview.issues.renamed.length
    for (const cell of preview.table) {
      if (!published.has(cell.date) && current.get(`${cell.roleId}|${cell.date}`) !== cell.value) changes += 1
    }
    const roleIds = [...new Set(preview.table.map((c) => c.roleId))]
    return { published, current, next, changes, roleIds }
  }

  useEffect(() => {
    if (!incoming) return
    window.history.replaceState({ ...window.history.state, ruleDraft: undefined }, '')
    runPreview(normalize(incoming.spec, scheduled))
    document.getElementById('rule-preview')?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  const diff = buildDiff()

  const savedSpec = specs.find((s) => s.id === specId)
  const currentKey = JSON.stringify(currentSpec())
  const savedKey = savedSpec ? JSON.stringify(normalize(savedSpec.spec, scheduled)) : null
  const dirty = currentKey !== savedKey
  const previewFresh = preview?.key === currentKey

  return (
    <div className="flex flex-col gap-6 pb-24 md:pb-10">
      <section className="flex flex-col gap-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">저장된 규칙</h2>
        {specs.length === 0 ? (
          <p className="text-muted-foreground text-base">
            아직 저장된 규칙이 없어요. 아래에서 역할마다 방식을 정하고 저장해 주세요.
          </p>
        ) : (
          <select
            className={selectClass}
            value={specId}
            onChange={(e) => selectSpec(e.target.value)}
            aria-label="저장된 규칙"
          >
            {specs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} v{s.version} · {formatDateTime(s.created_at)}
              </option>
            ))}
          </select>
        )}
        <p className="text-muted-foreground text-base">
          저장할 때마다 새 버전이 생기고, 예전 버전은 그대로 남아요. 같은 규칙과 같은 시드면 언제나 같은 결과가 나와요.
        </p>
      </section>

      <RuleChat boardId={boardId} spec={spec} onAdopt={adopt} initialMessages={incoming?.messages} />

      <section className="flex flex-col gap-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">역할별 방식</h2>
          <div className="flex items-center gap-2">
            <Switch id="json-mode" checked={jsonMode} onCheckedChange={toggleJson} />
            <Label htmlFor="json-mode" className="text-base">
              JSON으로 보기
            </Label>
          </div>
        </div>

        {jsonMode ? (
          <Textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            className="min-h-96 font-mono text-base"
            spellCheck={false}
            aria-label="규칙 JSON"
          />
        ) : (
          <ul className="flex flex-col divide-y">
            {spec.roles.map((rule) => {
              const lastSunday = rule.calendarRules.find((c) => c.rrule === LAST_SUNDAY)
              return (
                <li key={rule.roleId} className="flex flex-col gap-3 py-4">
                  <p className="text-base font-medium">{roleName.get(rule.roleId) ?? '삭제된 역할'}</p>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-base">방식</Label>
                      <select
                        className={selectClass}
                        value={rule.method}
                        onChange={(e) => updateRule(rule.roleId, { method: e.target.value as RoleRule['method'] })}
                      >
                        {Object.entries(METHOD_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {rule.method === 'derived' ? (
                      <>
                        <div className="flex flex-col gap-1.5">
                          <Label className="text-base">따라갈 역할</Label>
                          <select
                            className={selectClass}
                            value={rule.derivedFrom?.roleId ?? ''}
                            onChange={(e) =>
                              updateRule(rule.roleId, {
                                derivedFrom: { roleId: e.target.value, offset: rule.derivedFrom?.offset ?? 1 },
                              })
                            }
                          >
                            <option value="">선택</option>
                            {spec.roles
                              .filter((r) => r.roleId !== rule.roleId)
                              .map((r) => (
                                <option key={r.roleId} value={r.roleId}>
                                  {roleName.get(r.roleId)}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label className="text-base">몇 번째 다음 사람</Label>
                          <Input
                            type="number"
                            className="h-11 text-base"
                            value={rule.derivedFrom?.offset ?? 1}
                            onChange={(e) =>
                              updateRule(rule.roleId, {
                                derivedFrom: {
                                  roleId: rule.derivedFrom?.roleId ?? '',
                                  offset: Number(e.target.value) || 0,
                                },
                              })
                            }
                          />
                        </div>
                      </>
                    ) : rule.method !== 'manual' && rule.method !== 'fixed' ? (
                      <div className="flex flex-col gap-1.5">
                        <Label className="text-base">최소 간격(주)</Label>
                        <Input
                          type="number"
                          min={0}
                          max={52}
                          className="h-11 text-base"
                          value={rule.minGapWeeks}
                          onChange={(e) =>
                            updateRule(rule.roleId, {
                              minGapWeeks: Math.max(0, Math.min(52, Number(e.target.value) || 0)),
                            })
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                  {rule.method !== 'manual' && (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <Switch
                          id={`last-${rule.roleId}`}
                          checked={!!lastSunday}
                          onCheckedChange={(checked) =>
                            updateRule(rule.roleId, {
                              calendarRules: checked
                                ? [...rule.calendarRules, { rrule: LAST_SUNDAY, value: '', advance: false }]
                                : rule.calendarRules.filter((c) => c.rrule !== LAST_SUNDAY),
                            })
                          }
                        />
                        <Label htmlFor={`last-${rule.roleId}`} className="text-base">
                          매달 마지막 주일은
                        </Label>
                      </div>
                      {lastSunday && (
                        <Input
                          className="h-11 max-w-60 text-base"
                          placeholder="예: 연합예배"
                          value={lastSunday.value}
                          onChange={(e) =>
                            updateRule(rule.roleId, {
                              calendarRules: rule.calendarRules.map((c) =>
                                c.rrule === LAST_SUNDAY ? { ...c, value: e.target.value } : c,
                              ),
                            })
                          }
                        />
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="spec-name" className="text-base">
              규칙 이름
            </Label>
            <Input id="spec-name" className="h-11 text-base" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button className="h-11 text-base" onClick={save} disabled={pending}>
            새 버전으로 저장
          </Button>
        </div>
      </section>

      <section id="rule-preview" className="flex scroll-mt-4 flex-col gap-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">미리 만들어 보기</h2>
        <p className="text-muted-foreground text-base">
          {dirty ? '편집 중인 규칙' : `${savedSpec?.name} v${savedSpec?.version}`}으로 만들어요. 공개된 날짜와 손으로
          고친 칸은 바꾸지 않고, 순서는 지난 배정에서 이어가요.
          {dirty && ' 적용하려면 먼저 새 버전으로 저장해 주세요.'}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="run-from" className="text-base">
              시작
            </Label>
            <Input
              id="run-from"
              type="date"
              className="h-11 text-base"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="run-to" className="text-base">
              끝
            </Label>
            <Input
              id="run-to"
              type="date"
              className="h-11 text-base"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="run-seed" className="text-base">
              시드
            </Label>
            <Input
              id="run-seed"
              className="h-11 text-base"
              placeholder="비워 두면 자동"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            className="h-11 text-base"
            onClick={() => choosePreset(presets.next)}
            disabled={pending}
          >
            다음 3개월 만들기
          </Button>
          <Button
            variant="outline"
            className="h-11 text-base"
            onClick={() => choosePreset(presets.redo)}
            disabled={pending}
          >
            2주 뒤부터 다시 만들기
          </Button>
          <Button variant="outline" className="h-11 text-base" onClick={() => runPreview()} disabled={pending}>
            미리 보기
          </Button>
          {preview && diff && (
            <Button
              className="h-11 text-base"
              onClick={() => setConfirmOpen(true)}
              disabled={pending || diff.changes === 0 || dirty || !previewFresh}
            >
              {dirty
                ? '저장한 뒤 적용할 수 있어요'
                : !previewFresh
                  ? '다시 미리 본 뒤 적용할 수 있어요'
                  : `${diff.changes}칸 적용하기`}
            </Button>
          )}
        </div>

        {preview && diff && (
          <div className="flex flex-col gap-3">
            {(preview.issues.removed.length > 0 || preview.issues.renamed.length > 0) && (
              <div className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-base dark:bg-amber-950/30">
                <p className="font-medium">시작일 전 칸은 순서를 그대로 둬요.</p>
                {preview.issues.renamed.length > 0 && (
                  <p>이름이 바뀐 칸 {preview.issues.renamed.length}개는 새 이름으로 함께 고쳐요.</p>
                )}
                {preview.issues.removed.length > 0 && (
                  <>
                    <p>후보에서 빠진 사람이 아직 배정된 칸이에요. 편집 화면에서 직접 바꿔 주세요.</p>
                    <ul className="flex flex-col gap-1">
                      {preview.issues.removed.map((c, i) => (
                        <li key={i}>
                          {shortDateWithDay(c.date)} {roleName.get(c.roleId)}: {c.value}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            {preview.warnings.length > 0 && (
              <ul className="bg-highlight/40 flex flex-col gap-1 rounded-md p-3 text-base">
                {preview.warnings.map((w, i) => (
                  <li key={i}>
                    {shortDateWithDay(w.date)} {roleName.get(w.roleId)}: {w.message}
                  </li>
                ))}
              </ul>
            )}
            {diff.roleIds.length === 0 ? (
              <p className="text-muted-foreground text-base">
                자동으로 채울 역할이 없어요. 방식을 직접 입력 외로 바꿔 주세요.
              </p>
            ) : (
              <div className="max-h-[70vh] overflow-auto rounded-md border">
                <table className="border-separate border-spacing-0 text-base">
                  <thead>
                    <tr>
                      <th className="bg-background sticky top-0 left-0 z-20 min-w-36 border-r border-b px-3 py-2 text-left">
                        역할
                      </th>
                      {preview.columns.map((c) => (
                        <th
                          key={c.date}
                          className={cn(
                            'bg-background sticky top-0 z-10 min-w-24 border-b px-3 py-2 text-left font-medium whitespace-nowrap',
                            diff.published.has(c.date) && 'text-muted-foreground',
                          )}
                        >
                          {shortDateWithDay(c.date)}
                          {diff.published.has(c.date) && <span className="block text-base">공개됨</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {diff.roleIds.map((roleId) => (
                      <tr key={roleId}>
                        <th className="bg-background sticky left-0 z-10 border-r border-b px-3 py-2 text-left font-medium whitespace-nowrap">
                          {roleName.get(roleId)}
                        </th>
                        {preview.columns.map((c) => {
                          const key = `${roleId}|${c.date}`
                          const next = diff.next.get(key)
                          const now = diff.current.get(key)
                          const locked = diff.published.has(c.date)
                          const changed = next !== undefined && next !== now && !locked
                          return (
                            <td
                              key={c.date}
                              className={cn(
                                'border-b px-3 py-2 whitespace-nowrap',
                                changed && 'bg-highlight text-highlight-foreground',
                                locked && 'text-muted-foreground',
                              )}
                            >
                              {locked ? now : (next ?? now ?? '')}
                              {changed && now && (
                                <span className="text-muted-foreground block line-through">{now}</span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{diff?.changes ?? 0}칸을 바꿀까요?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              변경 이력에 한 묶음으로 남고, 이력에서 칸마다 되돌릴 수 있어요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11 text-base">취소</AlertDialogCancel>
            <AlertDialogAction className="h-11 text-base" onClick={apply} disabled={pending}>
              적용
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
