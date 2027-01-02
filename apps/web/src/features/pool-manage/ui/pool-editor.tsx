import { useState, useTransition } from 'react'
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useRouter } from '@tanstack/react-router'
import { GripVertical, X } from 'lucide-react'
import { toast } from 'sonner'

import { shortRoleName } from '@/entities/duty/model/grid'
import { type BoardId, DUTY_LABELS, type DutyRole } from '@/entities/duty/model/types'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { cn } from '@durein/ui/lib/utils'
import { Button } from '@durein/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@durein/ui/select'

import { endCandidate, reorderCandidates } from '../api/actions'
import { type CandidateRow, candidateName } from '../model/candidates'
import { type CandidateOption, CandidatePicker } from './candidate-picker'

function roleLabel(role: DutyRole) {
  return role.group_name ? `${role.group_name} ${shortRoleName(role)}` : role.name
}

export function PoolEditor({
  board,
  roles,
  options,
  candidates,
}: {
  board: BoardId
  roles: DutyRole[]
  options: CandidateOption[]
  candidates: CandidateRow[]
}) {
  const duty = DUTY_LABELS[board]
  const [roleId, setRoleId] = useState(roles[0]?.id ?? '')
  const role = roles.find((r) => r.id === roleId) ?? roles[0]
  const counts = new Map<string, number>()
  for (const c of candidates) counts.set(c.role_id, (counts.get(c.role_id) ?? 0) + 1)
  const groups: { name: string; roles: DutyRole[] }[] = []
  for (const r of roles) {
    const name = r.group_name ?? ''
    const group = groups.at(-1)?.name === name ? groups.at(-1) : undefined
    if (group) group.roles.push(r)
    else groups.push({ name, roles: [r] })
  }

  if (!role) return <p className="text-muted-foreground p-6 text-base">{duty} 역할이 없어요.</p>
  const list = candidates.filter((c) => c.role_id === role.id)

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div className="border-b p-4 md:hidden">
        <Select value={role.id} onValueChange={setRoleId}>
          <SelectTrigger className="h-11 w-full text-base" aria-label={`${duty} 고르기`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            {roles.map((r) => (
              <SelectItem key={r.id} value={r.id} className="text-base">
                {roleLabel(r)} ({counts.get(r.id) ?? 0})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <nav aria-label={duty} className="hidden w-64 shrink-0 overflow-y-auto border-r p-3 md:block">
        {groups.map((group) => (
          <div key={`${group.name}-${group.roles[0].id}`} className="mb-3">
            {group.name && <p className="text-muted-foreground px-3 pt-2 pb-1 text-base font-semibold">{group.name}</p>}
            {group.roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoleId(r.id)}
                aria-current={r.id === role.id}
                className={cn(
                  'flex h-11 w-full items-center justify-between rounded-md px-3 text-left text-base',
                  r.id === role.id ? 'bg-primary text-primary-foreground font-semibold' : 'hover:bg-accent',
                )}
              >
                <span className="truncate">{r.name}</span>
                <span className={r.id === role.id ? 'text-primary-foreground' : 'text-muted-foreground'}>
                  {counts.get(r.id) ?? 0}
                </span>
              </button>
            ))}
          </div>
        ))}
      </nav>
      <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
        <div>
          <h3 className="text-xl font-bold">
            {roleLabel(role)}
            {!role.scheduled && <span className="text-muted-foreground ml-2 text-base font-normal">(고정 {duty})</span>}
          </h3>
          <p className="text-muted-foreground mt-1 text-base">
            위에서부터 차례로 배정해요. 손잡이를 끌어서 순서를 바꿔요.
          </p>
        </div>
        <SortableList key={role.id} roleId={role.id} list={list} />
        <CandidatePicker
          roleId={role.id}
          options={options.filter((o) => !list.some((c) => (o.kind === 'person' ? c.person_id : c.unit_id) === o.id))}
        />
      </section>
    </div>
  )
}

function SortableList({ roleId, list }: { roleId: string; list: CandidateRow[] }) {
  const router = useRouter()
  const [, start] = useTransition()
  const [order, setOrder] = useState(list)
  const signature = list.map((c) => c.id).join()
  const [source, setSource] = useState(signature)
  if (source !== signature) {
    setSource(signature)
    setOrder(list)
  }
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = order.findIndex((c) => c.id === active.id)
    const to = order.findIndex((c) => c.id === over.id)
    const next = arrayMove(order, from, to)
    setOrder(next)
    start(async () => {
      try {
        await reorderCandidates({ data: { roleId, ids: next.map((c) => c.id) } })
      } catch {
        toast.error('순서를 저장하지 못했어요.')
      }
      await router.invalidate()
    })
  }

  if (order.length === 0)
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-base">담당자가 없어요.</p>

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={order.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <ol className="divide-y rounded-lg border">
          {order.map((c, i) => (
            <SortableRow key={c.id} candidate={c} index={i} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  )
}

function SortableRow({ candidate, index }: { candidate: CandidateRow; index: number }) {
  const end = useFormAction(endCandidate)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: candidate.id,
  })
  const name = candidateName(candidate)
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'bg-background relative flex items-center gap-1 pr-1 text-base',
        isDragging && 'z-10 rounded-md shadow-lg',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="text-muted-foreground hover:bg-accent flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing"
        aria-label={`${name} 끌어서 옮기기`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-5" />
      </button>
      <span className="text-muted-foreground w-8 shrink-0 text-right tabular-nums">{index + 1}</span>
      <span className="min-w-0 flex-1 truncate px-2">{name}</span>
      <form
        action={async (data) => {
          const { ok, message } = await end(data)
          if (!ok) toast.error(message)
        }}
      >
        <input type="hidden" name="id" value={candidate.id} />
        <Button variant="ghost" size="icon" className="size-11" aria-label={`${name} 빼기`}>
          <X />
        </Button>
      </form>
    </li>
  )
}
