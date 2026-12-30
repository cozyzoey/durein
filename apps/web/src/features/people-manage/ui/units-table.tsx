import { useHydrated } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'

import { keepIds } from '@/shared/lib/keep-ids'
import { type Change, type SaveChange, type SaveState, useRowSaves } from '@/shared/lib/use-row-saves'
import { useSeenValue } from '@/shared/lib/use-seen-value'
import { RowStatus } from '@/shared/ui/row-status'
import { toFormData } from '@durein/platform/form-data'
import { Button } from '@durein/ui/button'
import { BodyCell, CornerCell, DataTable, HeadCell, PAGE_TABLE } from '@durein/ui/data-table'
import { EntityPicker, type PickerOption } from '@durein/ui/entity-picker'
import { cn } from '@durein/ui/lib/utils'

import {
  addMember,
  createUnit,
  deleteUnit,
  removeMember,
  renameUnit,
  restoreMember,
  setLeader,
  setUnitParent,
} from '../api/actions'
import type { Unit } from '../api/load-units.server'
import { SAVE_UNSURE } from '../model/save-unsure'
import { KIND_LABELS, leaderLabel, type UnitKind } from '../model/unit'
import { AddMenu } from './add-menu'
import { ChipList } from './chip-list'
import { ChoiceSelect } from './choice-select'
import { DeleteRowButton } from './delete-row-button'
import { InlineInput } from './inline-input'
import { NewEntryForm } from './new-entry-form'
import { ChipCell, RowCell, RowName, STACKED_BODY, STACKED_HEAD, STACKED_ROW, STACKED_TABLE } from './row-layout'

const NEW_ROW = 'new'

export function UnitsTable({ units, people }: { units: Unit[]; people: PickerOption[] }) {
  const ready = useHydrated()
  const { saves, save, tapsLocked } = useRowSaves({ latestNoticeOnly: true })
  const [kind, setKind] = useState<UnitKind>('team')
  const [order, setOrder] = useState(() => units.map((unit) => unit.id))
  const kept = keepIds(
    order,
    units.map((unit) => unit.id),
  )
  if (kept !== order) setOrder(kept)
  const byId = new Map(units.map((unit) => [unit.id, unit]))
  const rows = kept.map((id) => byId.get(id)!)
  const departments = units.filter((unit) => unit.kind === 'department')

  function isUnderParent(index: number) {
    const above = rows.slice(0, index).findLast((unit) => unit.kind === 'department')
    return Boolean(above && rows[index].parent_id === above.id)
  }

  function add(data: FormData) {
    const name = String(data.get('name')).trim()
    return save(NEW_ROW, {
      key: 'add',
      cell: `새 ${KIND_LABELS[kind]}`,
      save: () => createUnit({ data }),
      done: `${name} · 새로 만들었어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: 'add',
        cell: `새 ${KIND_LABELS[kind]}`,
        save: (added) => deleteUnit({ data: toFormData({ id: added?.undoData ?? '' }) }),
        done: `${name} · 만들기를 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  function describeSame(name: string) {
    const same = units.find((unit) => unit.name === name)
    if (!same) return null
    return `${name} 이름의 ${KIND_LABELS[same.kind]}이 이미 있어요. 하나 더 만들려면 한 번 더 눌러 주세요.`
  }

  return (
    <fieldset disabled={!ready} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <NewEntryForm
        label="새 팀·부서 이름"
        submit="만들기"
        describeSame={describeSame}
        onAdd={add}
        state={saves[NEW_ROW]}
      >
        <select
          name="kind"
          value={kind}
          onChange={(event) => setKind(event.target.value as UnitKind)}
          className="bg-background h-11 rounded-md border px-2 text-base"
          aria-label="새 팀·부서 종류"
        >
          {Object.entries(KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {kind === 'team' && (
          <select
            name="parent_id"
            className="bg-background h-11 max-w-full min-w-0 rounded-md border px-2 text-base max-sm:flex-1"
            aria-label="새 팀의 상위 부서"
          >
            <option value="">상위 부서 없음</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name} 아래
              </option>
            ))}
          </select>
        )}
      </NewEntryForm>
      <DataTable className={PAGE_TABLE} tableClassName={STACKED_TABLE}>
        <thead className={STACKED_HEAD}>
          <tr>
            <CornerCell className="text-muted-foreground w-40">이름</CornerCell>
            <HeadCell className="text-muted-foreground w-42">종류·상위 부서</HeadCell>
            <HeadCell className="text-muted-foreground w-36">팀장</HeadCell>
            <HeadCell className="text-muted-foreground">구성원</HeadCell>
            <HeadCell className="text-muted-foreground w-38">
              <span className="sr-only">저장 상태</span>
            </HeadCell>
            <HeadCell className="text-muted-foreground w-14">
              <span className="sr-only">삭제</span>
            </HeadCell>
          </tr>
        </thead>
        <tbody className={cn(STACKED_BODY, tapsLocked && 'pointer-events-none')}>
          {rows.map((unit, index) => (
            <UnitRow
              key={unit.id}
              unit={unit}
              indented={isUnderParent(index)}
              departments={departments}
              people={people}
              state={saves[unit.id]}
              onSave={(change) => save(unit.id, change)}
            />
          ))}
          {rows.length === 0 && (
            <tr className={STACKED_BODY}>
              <BodyCell colSpan={6} className="text-muted-foreground px-4 py-10 max-xl:block">
                아직 팀·부서가 없어요. 위에 이름을 적고 만들기를 눌러 주세요.
              </BodyCell>
            </tr>
          )}
        </tbody>
      </DataTable>
    </fieldset>
  )
}

function UnitRow({
  unit,
  indented,
  departments,
  people,
  state,
  onSave,
}: {
  unit: Unit
  indented: boolean
  departments: Unit[]
  people: PickerOption[]
  state?: SaveState
  onSave: SaveChange
}) {
  const { id, kind, name, members, parent_id: parentId } = unit
  const send = useSeenValue()
  const leader = leaderLabel(kind)
  const taken = new Set(members.map((member) => member.personId))

  function rename(next: string) {
    function change(seen: string, to: string, done: string): Change {
      return {
        key: 'name',
        cell: '이름',
        save: (undoing) =>
          renameUnit({ data: toFormData({ unit_id: id, name: to, seen, name_id: undoing?.undoData ?? '' }) }),
        done,
        unsure: SAVE_UNSURE,
      }
    }
    return send('name', name, next, (seen) =>
      onSave({
        ...change(seen, next, `이름을 바꿨어요: ${seen} → ${next}`),
        undo: change(next, seen, `이름을 되돌렸어요: ${seen}`),
      }),
    )
  }

  function move(next: string) {
    const label = departments.find((department) => department.id === next)?.name ?? '없음'
    function change(seen: string, to: string, done: string): Change {
      return {
        key: 'parent',
        cell: '부서',
        save: () => setUnitParent({ data: toFormData({ unit_id: id, parent_id: to, seen }) }),
        done,
        unsure: SAVE_UNSURE,
      }
    }
    return send('parent', parentId ?? '', next, (seen) =>
      onSave({
        ...change(seen, next, `${name} · 상위 부서를 바꿨어요: ${label}`),
        undo: change(next, seen, `${name} · 상위 부서를 되돌렸어요`),
      }),
    )
  }

  function lead(memberId: string, on: boolean) {
    const person = members.find((member) => member.id === memberId)?.name
    function change(to: boolean, done: string): Change {
      return {
        key: `leader:${memberId}`,
        cell: leader,
        tap: true,
        save: () => setLeader({ data: toFormData({ id: memberId, leader: to ? 'on' : 'off' }) }),
        done: `${name} · ${person} 님을 ${done}`,
        unsure: SAVE_UNSURE,
      }
    }
    return onSave({
      ...change(on, on ? `${leader}으로 정했어요` : `${leader}에서 뺐어요`),
      undo: change(!on, `되돌렸어요 (${leader})`),
    })
  }

  function join(person: PickerOption) {
    return onSave({
      key: `member:${person.key}`,
      cell: '구성원',
      tap: true,
      save: () => addMember({ data: toFormData({ unit_id: id, person_id: person.key }) }),
      done: `${name} · ${person.name} 님을 넣었어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: `member:${person.key}`,
        cell: '구성원',
        tap: true,
        save: (added) => removeMember({ data: toFormData({ id: added?.undoData ?? '' }) }),
        done: `${name} · ${person.name} 님 넣기를 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  function leave(memberId: string) {
    const member = members.find((other) => other.id === memberId)
    return onSave({
      key: `member:${member?.personId}`,
      voids: `leader:${memberId}`,
      cell: '구성원',
      tap: true,
      save: () => removeMember({ data: toFormData({ id: memberId }) }),
      done: `${name} · ${member?.name} 님을 뺐어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: `member:${member?.personId}`,
        cell: '구성원',
        tap: true,
        save: (removed) => restoreMember({ data: toFormData({ row: removed?.undoData ?? '' }) }),
        done: `${name} · ${member?.name} 님 빼기를 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  return (
    <tr className={cn(STACKED_ROW, kind === 'department' && 'bg-muted/40')}>
      <RowName className={cn(indented && 'max-xl:pl-3 xl:pl-5')}>
        <InlineInput
          value={name}
          required
          maxLength={30}
          aria-label={`${name} 이름`}
          className="px-2.5 font-semibold text-ellipsis max-xl:-ml-2.5 max-xl:text-lg"
          onSave={rename}
        />
      </RowName>
      <RowCell className="max-xl:order-2 max-xl:col-span-2">
        {kind === 'team' ? (
          <ChoiceSelect
            label={`${name} 상위 부서`}
            value={parentId}
            empty="팀 · 상위 부서 없음"
            options={departments.map((department) => ({ id: department.id, name: `팀 · ${department.name}` }))}
            onSave={move}
          />
        ) : (
          <span className="text-muted-foreground flex h-11 items-center text-base xl:px-2">{KIND_LABELS[kind]}</span>
        )}
      </RowCell>
      <ChipCell title={leader} className="max-xl:order-4">
        <ChipList
          label={`${name} ${leader}`}
          items={members
            .filter((member) => member.leader)
            .map((member) => ({
              id: member.id,
              label: member.name,
              removeLabel: `${name} ${leader}에서 ${member.name} 빼기`,
            }))}
          onRemove={(memberId) => lead(memberId, false)}
        >
          <AddMenu
            text={leader}
            label={`${name} ${leader} 정하기`}
            groups={[{ title: '구성원', items: members.filter((member) => !member.leader) }]}
            onPick={(memberId) => void lead(memberId, true)}
          />
        </ChipList>
      </ChipCell>
      <ChipCell titleAbove title={`구성원 ${members.length}명`} className="max-xl:order-5">
        <ChipList
          label={`${name} 구성원`}
          items={members.map((member) => ({
            id: member.id,
            label: member.name,
            removeLabel: `${name}에서 ${member.name} 빼기`,
          }))}
          empty="아직 없어요"
          onRemove={leave}
        />
        <MemberPicker name={name} options={people.filter((person) => !taken.has(person.key))} onPick={join} />
      </ChipCell>
      <RowCell className="max-xl:order-first max-xl:col-span-2 max-xl:col-start-2 max-xl:row-start-1">
        <RowStatus state={state} />
      </RowCell>
      <RowCell className="max-xl:order-3 xl:px-1">
        <DeleteRowButton
          name={name}
          description={
            kind === 'department'
              ? '구성원 기록도 함께 지워지고 되돌릴 수 없어요. 아래 팀은 상위 부서 없이 남아요.'
              : '구성원 기록도 함께 지워지고 되돌릴 수 없어요. 이미 채운 표 칸의 이름은 남아요.'
          }
          onDelete={() =>
            onSave({
              key: 'delete',
              cell: '삭제',
              tap: true,
              save: () => deleteUnit({ data: toFormData({ id }) }),
              done: `${name} · 지웠어요`,
              unsure: SAVE_UNSURE,
            })
          }
        />
      </RowCell>
    </tr>
  )
}

function MemberPicker({
  name,
  options,
  onPick,
}: {
  name: string
  options: PickerOption[]
  onPick: (person: PickerOption) => Promise<boolean>
}) {
  const [open, setOpen] = useState(false)
  const area = useRef<HTMLDivElement>(null)

  async function pick(person: PickerOption) {
    const ok = await onPick(person)
    if (ok) setTimeout(() => area.current?.querySelector('input')?.focus({ preventScroll: true }))
    return ok
  }

  return (
    <div ref={area} className="flex flex-wrap items-start gap-1.5 pt-1.5">
      {open && (
        <div className="min-w-40 flex-1">
          <EntityPicker
            options={options}
            label={`${name}에 넣을 사람 찾기`}
            placeholder="이름으로 찾기"
            autoFocus
            onPick={pick}
          />
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        className="h-11 rounded-xl px-3 text-base"
        aria-label={open ? `${name} 구성원 추가 닫기` : `${name} 구성원 추가`}
        onClick={() => setOpen(!open)}
      >
        {!open && <Plus aria-hidden />}
        {open ? '닫기' : '구성원'}
      </Button>
    </div>
  )
}
