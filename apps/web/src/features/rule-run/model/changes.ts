import { z } from 'zod'

import { type Ref, refKey } from '@/entities/rule-spec/model/schema'
import { isIsoDate } from '@durein/platform/dates'

import { type Alias, unmaskRef, unmaskText } from './pseudonym'

const refOut = z.union([
  z.strictObject({ person: z.string() }),
  z.strictObject({ unit: z.string() }),
  z.strictObject({ label: z.string() }),
])

export const changesSchema = z.strictObject({
  summary: z.string(),
  cells: z.array(z.strictObject({ date: z.string(), roleId: z.string(), value: z.string() })),
  candidates: z.array(z.strictObject({ action: z.enum(['add', 'remove']), roleId: z.string(), ref: refOut })),
  status: z.array(z.strictObject({ date: z.string(), status: z.enum(['published', 'draft']) })),
  dates: z.array(
    z.strictObject({
      date: z.string(),
      label: z.union([z.string(), z.null()]),
      skip: z.union([z.boolean(), z.null()]),
    }),
  ),
  roles: z.array(
    z.strictObject({
      action: z.enum(['add', 'update']),
      roleId: z.union([z.string(), z.null()]),
      name: z.string(),
      groupName: z.string(),
      scheduled: z.boolean(),
    }),
  ),
})
export type ChangesInput = z.infer<typeof changesSchema>

export type RoleInfo = { name: string; groupName: string; scheduled: boolean }
export type DateInfo = { status: 'published' | 'draft'; label: string | null; skip: boolean }

export type ChangeSet = {
  summary: string
  cells: { roleId: string; date: string; value: string; role: string; before: string; published: boolean }[]
  candidates: { action: 'add' | 'remove'; roleId: string; ref: Ref; role: string; name: string }[]
  status: { date: string; status: 'published' | 'draft' }[]
  dates: { date: string; label?: string | null; skip?: boolean }[]
  roles: (
    (RoleInfo & { action: 'add'; roleId: null }) | (RoleInfo & { action: 'update'; roleId: string; before: RoleInfo })
  )[]
}

export type ApplyInput = Omit<ChangeSet, 'summary'>

const LIMIT = 200

export function changeCount(changes: ApplyInput) {
  return (
    changes.cells.length +
    changes.candidates.length +
    changes.status.length +
    changes.dates.length +
    changes.roles.length
  )
}

export function roleLabel(role: RoleInfo) {
  return role.groupName ? `${role.groupName} ${role.name}` : role.name
}

export function toChangeSet(
  input: ChangesInput,
  ctx: {
    aliases: Alias[]
    roles: Map<string, RoleInfo>
    current: Map<string, string>
    dates: Map<string, DateInfo>
    candidates: Map<string, Ref[]>
    names: Map<string, string>
  },
): { ok: true; changes: ChangeSet } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const total =
    input.cells.length + input.candidates.length + input.status.length + input.dates.length + input.roles.length
  if (total > LIMIT) errors.push(`한 번에 ${LIMIT}개까지만 바꿀 수 있어요`)
  const roleName = (id: string) => {
    const role = ctx.roles.get(id)
    if (!role) errors.push(`없는 역할 id: ${id}`)
    return role ? roleLabel(role) : ''
  }
  const checkDate = (date: string) => {
    if (!isIsoDate(date)) errors.push(`날짜 형식이 아니에요: ${date}`)
  }

  const cells: ChangeSet['cells'] = []
  const seen = new Set<string>()
  for (const cell of input.cells) {
    const role = roleName(cell.roleId)
    checkDate(cell.date)
    const key = `${cell.roleId}|${cell.date}`
    if (seen.has(key)) errors.push(`같은 칸을 두 번 바꿨어요: ${role} ${cell.date}`)
    seen.add(key)
    const value = unmaskText(cell.value, ctx.aliases).trim().slice(0, 200)
    const before = ctx.current.get(key) ?? ''
    if (role && value !== before) {
      cells.push({
        roleId: cell.roleId,
        date: cell.date,
        value,
        role,
        before,
        published: ctx.dates.get(cell.date)?.status === 'published',
      })
    }
  }

  const candidates: ChangeSet['candidates'] = []
  for (const change of input.candidates) {
    const role = roleName(change.roleId)
    const ref = unmaskRef(change.ref, ctx.aliases)
    if (!ref || ('label' in ref && !ref.label.trim())) {
      errors.push(`모르는 사람 또는 단위: ${JSON.stringify(change.ref)}`)
      continue
    }
    const key = refKey(ref)
    const has = (ctx.candidates.get(change.roleId) ?? []).some((r) => refKey(r) === key)
    if (change.action === 'add' ? has : !has) continue
    if (role)
      candidates.push({
        action: change.action,
        roleId: change.roleId,
        ref,
        role,
        name: 'label' in ref ? ref.label : (ctx.names.get(key) ?? '?'),
      })
  }

  const status: ChangeSet['status'] = []
  for (const s of input.status) {
    checkDate(s.date)
    if ((ctx.dates.get(s.date)?.status ?? 'draft') !== s.status) status.push(s)
  }

  const dates: ChangeSet['dates'] = []
  for (const d of input.dates) {
    checkDate(d.date)
    const before = ctx.dates.get(d.date)
    const patch: ChangeSet['dates'][number] = { date: d.date }
    const label = d.label === null ? undefined : unmaskText(d.label, ctx.aliases).trim().slice(0, 40) || null
    if (label !== undefined && label !== (before?.label ?? null)) patch.label = label
    if (d.skip !== null && d.skip !== (before?.skip ?? false)) patch.skip = d.skip
    if ('label' in patch || 'skip' in patch) dates.push(patch)
  }

  const roles: ChangeSet['roles'] = []
  for (const r of input.roles) {
    const info = {
      name: unmaskText(r.name, ctx.aliases).trim().slice(0, 40),
      groupName: unmaskText(r.groupName, ctx.aliases).trim().slice(0, 40),
      scheduled: r.scheduled,
    }
    if (!info.name) {
      errors.push('역할 이름이 비어 있어요')
      continue
    }
    if (r.action === 'add') {
      roles.push({ action: 'add', roleId: null, ...info })
      continue
    }
    const before = r.roleId ? ctx.roles.get(r.roleId) : undefined
    if (!r.roleId || !before) {
      errors.push(`없는 역할 id: ${r.roleId}`)
      continue
    }
    if (before.name !== info.name || before.groupName !== info.groupName || before.scheduled !== info.scheduled) {
      roles.push({ action: 'update', roleId: r.roleId, before, ...info })
    }
  }

  if (errors.length) return { ok: false, errors }
  const changes = { summary: unmaskText(input.summary, ctx.aliases), cells, candidates, status, dates, roles }
  if (changeCount(changes) === 0) return { ok: false, errors: ['지금 상태와 달라지는 내용이 없어요'] }
  return { ok: true, changes }
}
