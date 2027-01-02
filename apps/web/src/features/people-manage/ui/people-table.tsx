import { useHydrated } from '@tanstack/react-router'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'

import { addCandidate, endCandidate, restoreCandidate } from '@/features/pool-manage/api/actions'
import { keepIds } from '@/shared/lib/keep-ids'
import { type Change, type SaveChange, type SaveState, useRowSaves } from '@/shared/lib/use-row-saves'
import { useSeenValue } from '@/shared/lib/use-seen-value'
import { RowStatus } from '@/shared/ui/row-status'
import { toFormData } from '@durein/platform/form-data'
import { Button } from '@durein/ui/button'
import { BodyCell, CornerCell, DataTable, HeadCell, PAGE_TABLE } from '@durein/ui/data-table'
import { Input } from '@durein/ui/input'
import { cn } from '@durein/ui/lib/utils'
import { Switch } from '@durein/ui/switch'

import {
  addMember,
  addPerson,
  deletePerson,
  removeMember,
  restoreMember,
  setLeader,
  updatePerson,
} from '../api/actions'
import { describePerson, type DutyChoice, findPeople, type Person, type UnitChoice } from '../model/person'
import { SAVE_UNSURE } from '../model/save-unsure'
import { TITLES } from '../model/titles'
import { KIND_LABELS, leaderLabel } from '../model/unit'
import { AddMenu } from './add-menu'
import { ChipList } from './chip-list'
import { ChoiceSelect } from './choice-select'
import { DeleteRowButton } from './delete-row-button'
import { InlineInput } from './inline-input'
import { NewEntryForm } from './new-entry-form'
import { ChipCell, RowCell, RowName, STACKED_BODY, STACKED_HEAD, STACKED_ROW, STACKED_TABLE } from './row-layout'

const NEW_ROW = 'new'

export function PeopleTable({
  people,
  units,
  duties,
  canEditDuties,
  startQuery,
}: {
  people: Person[]
  units: UnitChoice[]
  duties: DutyChoice[]
  canEditDuties: boolean
  startQuery: string
}) {
  const ready = useHydrated()
  const { saves, save, tapsLocked } = useRowSaves({ latestNoticeOnly: true })
  const [query, setQuery] = useState(startQuery)
  const [adding, setAdding] = useState(false)
  const [order, setOrder] = useState(() => people.map((person) => person.id))
  const kept = keepIds(
    order,
    people.map((person) => person.id),
  )
  if (kept !== order) setOrder(kept)
  const [found, setFound] = useState<Set<string> | null>(() => findIds(startQuery))
  const byId = new Map(people.map((person) => [person.id, person]))
  const shown = kept.filter((id) => !found || found.has(id)).map((id) => byId.get(id)!)

  function findIds(term: string) {
    return term.trim() ? new Set(findPeople(people, term).map((person) => person.id)) : null
  }

  function search(term: string) {
    setQuery(term)
    setFound(findIds(term))
  }

  async function add(data: FormData) {
    const name = String(data.get('name')).trim()
    const ok = await save(NEW_ROW, {
      key: 'add',
      cell: '새 사람',
      save: () => addPerson({ data }),
      done: `${name} 님을 명단에 추가했어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: 'add',
        cell: '새 사람',
        save: (added) => deletePerson({ data: toFormData({ id: added?.undoData ?? '' }) }),
        done: `${name} 님 추가를 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
    if (ok) search('')
    return ok
  }

  function describeSame(name: string) {
    const same = people.filter((person) => person.name === name)
    if (same.length === 0) return null
    const who = same.map(describePerson).filter(Boolean).join(', ')
    return `${name} 님이 이미 있어요${who && ` (${who})`}. 이름이 같은 다른 분이면 한 번 더 눌러 주세요.`
  }

  return (
    <fieldset disabled={!ready} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => search(event.target.value)}
          placeholder="이름 찾기"
          aria-label="이름 찾기"
          className="h-11 w-24 min-w-24 flex-1 text-base sm:max-w-56 md:text-base"
        />
        <span className="text-muted-foreground text-base whitespace-nowrap">{shown.length}명</span>
        <Button
          type="button"
          variant={adding ? 'outline' : 'default'}
          className="ml-auto h-11 text-base"
          aria-expanded={adding}
          onClick={() => setAdding(!adding)}
        >
          {adding ? <X aria-hidden /> : <Plus aria-hidden />}
          {adding ? '닫기' : '사람 추가'}
        </Button>
      </div>
      {adding && (
        <NewEntryForm
          label="새로 올 사람 이름"
          submit="추가"
          autoFocus
          describeSame={describeSame}
          onAdd={add}
          state={saves[NEW_ROW]}
        >
          <select
            name="title"
            defaultValue=""
            className="bg-background h-11 rounded-md border px-2 text-base"
            aria-label="새로 올 사람 직분"
          >
            <option value="">직분 없음</option>
            {TITLES.map((title) => (
              <option key={title}>{title}</option>
            ))}
          </select>
        </NewEntryForm>
      )}
      <DataTable className={PAGE_TABLE} tableClassName={STACKED_TABLE}>
        <thead className={STACKED_HEAD}>
          <tr>
            <CornerCell className="text-muted-foreground w-36">이름</CornerCell>
            <HeadCell className="text-muted-foreground">소속</HeadCell>
            <HeadCell className="text-muted-foreground">맡은 역할</HeadCell>
            <HeadCell className="text-muted-foreground w-33">직분</HeadCell>
            <HeadCell className="text-muted-foreground w-28">상태</HeadCell>
            <HeadCell className="text-muted-foreground w-34">
              <span className="sr-only">저장 상태</span>
            </HeadCell>
            <HeadCell className="text-muted-foreground w-14">
              <span className="sr-only">삭제</span>
            </HeadCell>
          </tr>
        </thead>
        <tbody className={cn(STACKED_BODY, tapsLocked && 'pointer-events-none')}>
          {shown.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              units={units}
              duties={duties}
              canEditDuties={canEditDuties}
              state={saves[person.id]}
              onSave={(change) => save(person.id, change)}
            />
          ))}
          {shown.length === 0 && (
            <tr className={STACKED_BODY}>
              <BodyCell colSpan={7} className="text-muted-foreground px-4 py-10 max-xl:block">
                {query.trim() ? '찾는 사람이 없어요.' : '아직 사람이 없어요. 위의 사람 추가로 넣어 주세요.'}
              </BodyCell>
            </tr>
          )}
        </tbody>
      </DataTable>
    </fieldset>
  )
}

function PersonRow({
  person,
  units,
  duties,
  canEditDuties,
  state,
  onSave,
}: {
  person: Person
  units: UnitChoice[]
  duties: DutyChoice[]
  canEditDuties: boolean
  state?: SaveState
  onSave: SaveChange
}) {
  const [pickedActive, setPickedActive] = useState<boolean | null>(null)
  const send = useSeenValue()
  const { id, name } = person
  const active = pickedActive ?? person.active
  const title = person.title ?? ''
  const titles = [...new Set<string>([...TITLES, ...(title ? [title] : [])])].map((t) => ({ id: t, name: t }))
  const joined = new Set(person.units.map((unit) => unit.unitId))
  const taken = new Set(person.duties.map((duty) => duty.roleId))

  function edit(field: 'name' | 'title' | 'active', cell: string, seen: string, value: string, done: string): Change {
    return {
      key: field,
      cell,
      save: () => updatePerson({ data: toFormData({ id, field, seen, value }) }),
      done,
      unsure: SAVE_UNSURE,
    }
  }

  function rename(next: string, seen: string) {
    return onSave({
      ...edit('name', '이름', seen, next, `이름을 바꿨어요: ${seen} → ${next}`),
      undo: edit('name', '이름', next, seen, `이름을 되돌렸어요: ${seen}`),
    })
  }

  function saveTitle(next: string) {
    return send('title', title, next, (seen) =>
      onSave({
        ...edit('title', '직분', seen, next, `${name} · 직분을 ${next ? `${next}로` : '없음으로'} 바꿨어요`),
        undo: edit('title', '직분', next, seen, `${name} · 직분을 되돌렸어요`),
      }),
    )
  }

  async function saveActive(next: boolean) {
    setPickedActive(next)
    await send('active', person.active ? 'on' : 'off', next ? 'on' : 'off', (seen) =>
      onSave({
        ...edit('active', '상태', seen, next ? 'on' : 'off', `${name} · ${next ? '활동으로' : '쉼으로'} 바꿨어요`),
        undo: edit('active', '상태', next ? 'on' : 'off', seen, `${name} · 상태를 되돌렸어요`),
      }),
    )
    setPickedActive((current) => (current === next ? null : current))
  }

  function joinUnit(unitId: string) {
    const unit = units.find((choice) => choice.id === unitId)
    void onSave({
      key: `unit:${unitId}`,
      cell: '소속',
      tap: true,
      save: () => addMember({ data: toFormData({ unit_id: unitId, person_id: id }) }),
      done: `${name} · ${unit?.name} 소속을 더했어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: `unit:${unitId}`,
        cell: '소속',
        tap: true,
        save: (added) => removeMember({ data: toFormData({ id: added?.undoData ?? '' }) }),
        done: `${name} · ${unit?.name} 소속을 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  function leaveUnit(memberId: string) {
    const unit = person.units.find((joinedUnit) => joinedUnit.id === memberId)
    return onSave({
      key: `unit:${unit?.unitId}`,
      voids: `leader:${memberId}`,
      cell: '소속',
      tap: true,
      save: () => removeMember({ data: toFormData({ id: memberId }) }),
      done: `${name} · ${unit?.name} 소속을 뺐어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: `unit:${unit?.unitId}`,
        cell: '소속',
        tap: true,
        save: (removed) => restoreMember({ data: toFormData({ row: removed?.undoData ?? '' }) }),
        done: `${name} · ${unit?.name} 소속을 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  function lead(memberId: string, leader: boolean) {
    const unit = person.units.find((joinedUnit) => joinedUnit.id === memberId)!
    const role = `${unit.name} ${leaderLabel(unit.kind)}`
    function change(on: boolean, done: string): Change {
      return {
        key: `leader:${memberId}`,
        cell: '역할',
        tap: true,
        save: () => setLeader({ data: toFormData({ id: memberId, leader: on ? 'on' : 'off' }) }),
        done: `${name} · ${role} 역할을 ${done}`,
        unsure: SAVE_UNSURE,
      }
    }
    return onSave({ ...change(leader, leader ? '줬어요' : '뺐어요'), undo: change(!leader, '되돌렸어요') })
  }

  function takeDuty(roleId: string) {
    const duty = duties.find((choice) => choice.id === roleId)
    void onSave({
      key: `duty:${roleId}`,
      cell: '역할',
      tap: true,
      save: () => addCandidate({ data: toFormData({ role_id: roleId, kind: 'person', value: id }) }),
      done: `${name} · ${duty?.label} 역할을 줬어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: `duty:${roleId}`,
        cell: '역할',
        tap: true,
        save: (added) => endCandidate({ data: toFormData({ id: added?.undoData ?? '' }) }),
        done: `${name} · ${duty?.label} 역할을 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  function dropDuty(candidateId: string) {
    const duty = person.duties.find((choice) => choice.id === candidateId)
    return onSave({
      key: `duty:${duty?.roleId}`,
      cell: '역할',
      tap: true,
      save: () => endCandidate({ data: toFormData({ id: candidateId }) }),
      done: `${name} · ${duty?.name} 역할을 뺐어요`,
      unsure: SAVE_UNSURE,
      undo: {
        key: `duty:${duty?.roleId}`,
        cell: '역할',
        tap: true,
        save: (removed) => restoreCandidate({ data: toFormData({ row: removed?.undoData ?? '' }) }),
        done: `${name} · ${duty?.name} 역할을 되돌렸어요`,
        unsure: SAVE_UNSURE,
      },
    })
  }

  const leading = person.units.filter((unit) => unit.leader)
  return (
    <tr className={cn(STACKED_ROW, 'hover:bg-muted/30')}>
      <RowName>
        <InlineInput
          value={name}
          required
          maxLength={30}
          aria-label={`${name} 이름`}
          className={cn(
            'px-2.5 font-semibold text-ellipsis max-xl:-ml-2.5 max-xl:text-lg',
            !active && 'text-muted-foreground',
          )}
          onSave={rename}
        />
        {person.order && (
          <span className="text-muted-foreground block pb-1 text-base font-normal xl:px-2.5">{person.order}</span>
        )}
      </RowName>
      <ChipCell title="소속">
        <ChipList
          label={`${name} 소속`}
          items={person.units.map((unit) => ({
            id: unit.id,
            label: unit.name,
            removeLabel: `${name} ${unit.name} 소속 빼기`,
          }))}
          onRemove={leaveUnit}
        >
          <AddMenu
            text="소속"
            label={`${name} 소속 더하기`}
            groups={(['department', 'team', 'group'] as const).map((kind) => ({
              title: KIND_LABELS[kind],
              items: units.filter((unit) => unit.kind === kind && !joined.has(unit.id)),
            }))}
            onPick={joinUnit}
          />
        </ChipList>
      </ChipCell>
      <ChipCell title="역할">
        <ChipList
          label={`${name} 맡은 역할`}
          items={[
            ...leading.map((unit) => ({ id: unit.id, label: `${unit.name} ${leaderLabel(unit.kind)}`, fixed: false })),
            ...person.duties.map((duty) => ({ id: duty.id, label: duty.name, fixed: !canEditDuties })),
          ].map(({ fixed, ...item }) => ({
            ...item,
            removeLabel: fixed ? undefined : `${name} ${item.label} 역할 빼기`,
          }))}
          onRemove={(chip) => (leading.some((unit) => unit.id === chip) ? lead(chip, false) : dropDuty(chip))}
        >
          <AddMenu
            text="역할"
            label={`${name} 역할 더하기`}
            groups={[
              {
                title: '팀장',
                items: person.units
                  .filter((unit) => !unit.leader)
                  .map((unit) => ({ id: unit.id, name: `${unit.name} ${leaderLabel(unit.kind)}` })),
              },
              ...(canEditDuties ? [...new Set(duties.map((duty) => duty.group))] : []).map((group) => ({
                title: group || '섬김',
                items: duties.filter((duty) => duty.group === group && !taken.has(duty.id)),
              })),
            ]}
            onPick={(picked) =>
              person.units.some((unit) => unit.id === picked) ? void lead(picked, true) : takeDuty(picked)
            }
          />
        </ChipList>
      </ChipCell>
      <RowCell className="max-[15rem]:col-span-full">
        <ChoiceSelect
          label={`${name} 직분`}
          value={person.title}
          empty="직분 없음"
          options={titles}
          onSave={saveTitle}
        />
      </RowCell>
      <RowCell>
        <label className="flex h-11 cursor-pointer items-center gap-2 px-1 text-base whitespace-nowrap">
          <Switch checked={active} aria-label={`${name} 활동`} onCheckedChange={(next) => void saveActive(next)} />
          {active ? '활동' : '쉼'}
        </label>
      </RowCell>
      <RowCell className="max-xl:order-first max-xl:col-span-2 max-xl:col-start-2 max-xl:row-start-1">
        <RowStatus state={state} />
      </RowCell>
      <RowCell className="xl:px-1">
        <DeleteRowButton
          name={name}
          description="소속과 맡은 역할에서도 빠지고 되돌릴 수 없어요. 이미 채운 섬김표 칸의 이름은 남아요. 잠시 쉬는 분이면 상태를 쉼으로 바꿔 주세요."
          onDelete={() =>
            onSave({
              key: 'delete',
              cell: '삭제',
              tap: true,
              save: () => deletePerson({ data: toFormData({ id }) }),
              done: `${name} 님을 명단에서 지웠어요`,
              unsure: SAVE_UNSURE,
            })
          }
        />
      </RowCell>
    </tr>
  )
}
