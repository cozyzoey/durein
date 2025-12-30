import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  size,
  useFloating,
} from '@floating-ui/react'
import {
  Building2,
  ChevronDown,
  Loader2,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react'

import type { Member } from '@/entities/member/model/types'
import type {
  EligibleAssignee,
  ServiceWithDetails,
} from '@/entities/service/model/types'
import { useDepartments } from '@/features/department/api/use-departments'
import { useCreateMember, useMembers } from '@/features/member/api/use-members'
import { useRoleTypes } from '@/features/role-type/api/use-role-types'
import { useUpdateService } from '@/features/service/api/use-services'
import {
  type AssignmentWithMember,
  useBatchUpsertAssignments,
  useDeleteAssignment,
} from '@/features/service-assignment/api/use-service-assignments'
import { cn } from '@/shared/lib'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Modal } from '@/shared/ui/modal'
import { Textarea } from '@/shared/ui/textarea'

interface SpecialRoleAssignment {
  id: string
  assignmentId?: number
  roleTypeId: number | null
  memberId: number | null
  isDeleted?: boolean
  directName?: string
}

type AssigneeMode = 'member' | 'department'

const DEPARTMENT_TOGGLE_ROLES: { serviceTypeId: number; roleTypeId: number }[] =
  [
    { serviceTypeId: 3, roleTypeId: 10 },
    { serviceTypeId: 2, roleTypeId: 9 },
  ]

const DEPARTMENT_ORDER: Record<string, number> = {
  가정선교부: 1,
  청년선교부: 2,
  중고등부: 3,
  초등부: 4,
  영유아부: 5,
}

function isDepartmentToggleRole(
  serviceTypeId: number | null,
  roleTypeId: number
): boolean {
  if (!serviceTypeId) return false
  return DEPARTMENT_TOGGLE_ROLES.some(
    (r) => r.serviceTypeId === serviceTypeId && r.roleTypeId === roleTypeId
  )
}

interface SingleSelectProps {
  options: { id: number; name: string }[]
  value: number | null
  onChange: (value: number | null) => void
  placeholder: string
  onDirectInput?: () => void
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  dropdownRef: (el: HTMLDivElement | null) => void
  floatingRef: (el: HTMLDivElement | null) => void
  className?: string
}

function SingleSelect({
  options,
  value,
  onChange,
  placeholder,
  onDirectInput,
  isOpen,
  onOpenChange,
  dropdownRef,
  floatingRef,
  className,
}: SingleSelectProps) {
  const selectedOption = options.find((o) => o.id === value)

  const { refs, floatingStyles } = useFloating({
    open: isOpen,
    placement: 'bottom-start',
    middleware: [
      offset(4),
      flip({ padding: 20 }),
      size({
        apply({ availableHeight, rects, elements }) {
          elements.floating.style.maxHeight = `${availableHeight - 20}px`
          elements.floating.style.width = `${rects.reference.width}px`
        },
        padding: 20,
      }),
    ],
    whileElementsMounted: autoUpdate,
  })

  return (
    <div
      ref={(el) => {
        refs.setReference(el)
        dropdownRef(el)
      }}
      className={cn('min-w-0 flex-1', className)}
    >
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        className={cn(
          'flex h-11 w-full items-center gap-1 overflow-hidden rounded-xl border border-slate-200 bg-white px-3 text-left text-base transition-colors',
          isOpen && 'border-slate-400 ring-1 ring-slate-400'
        )}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            !selectedOption && 'text-slate-400'
          )}
        >
          {selectedOption?.name ?? placeholder}
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen && (
        <FloatingPortal>
          <div
            ref={(el) => {
              refs.setFloating(el)
              floatingRef(el)
            }}
            style={floatingStyles}
            className="z-50 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            {onDirectInput && (
              <button
                type="button"
                onClick={() => {
                  onDirectInput()
                  onOpenChange(false)
                }}
                className="flex w-full items-center px-3 py-2 text-left text-base text-slate-500 hover:bg-slate-50"
              >
                직접입력
              </button>
            )}
            {options.map((option) => {
              const isSelected = option.id === value
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    onChange(option.id)
                    onOpenChange(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-2 text-left text-base hover:bg-slate-50',
                    isSelected && 'bg-slate-100 font-medium'
                  )}
                >
                  <span>{option.name}</span>
                  {isSelected && <span className="text-slate-600">✓</span>}
                </button>
              )
            })}
          </div>
        </FloatingPortal>
      )}
    </div>
  )
}

interface MultiSelectProps {
  eligibleMembers: Member[]
  selectedIds: number[]
  onToggle: (memberId: number) => void
  onRemove: (memberId: number) => void
  onDirectInput: () => void
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  dropdownRef: (el: HTMLDivElement | null) => void
  floatingRef: (el: HTMLDivElement | null) => void
}

function MultiSelect({
  eligibleMembers,
  selectedIds,
  onToggle,
  onRemove,
  onDirectInput,
  isOpen,
  onOpenChange,
  dropdownRef,
  floatingRef,
}: MultiSelectProps) {
  const selectedMembers = eligibleMembers.filter((m) =>
    selectedIds.includes(m.id)
  )

  const { refs, floatingStyles } = useFloating({
    open: isOpen,
    placement: 'bottom-start',
    middleware: [
      offset(4),
      flip({ padding: 20 }),
      size({
        apply({ availableHeight, rects, elements }) {
          elements.floating.style.maxHeight = `${availableHeight - 20}px`
          elements.floating.style.width = `${rects.reference.width}px`
        },
        padding: 20,
      }),
    ],
    whileElementsMounted: autoUpdate,
  })

  return (
    <div
      ref={(el) => {
        refs.setReference(el)
        dropdownRef(el)
      }}
      className="min-w-0 flex-1"
    >
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        className={cn(
          'flex h-11 w-full items-center gap-0.5 overflow-hidden rounded-xl border border-slate-200 bg-white px-3 text-left text-base transition-colors',
          isOpen && 'border-slate-400 ring-1 ring-slate-400'
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
          {selectedMembers.length === 0 ? (
            <span className="text-slate-400">선택</span>
          ) : (
            selectedMembers.map((member) => (
              <span
                key={member.id}
                className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-base text-slate-900"
              >
                {member.name}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(member.id)
                  }}
                  className="rounded-full p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="size-4" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen && (
        <FloatingPortal>
          <div
            ref={(el) => {
              refs.setFloating(el)
              floatingRef(el)
            }}
            style={floatingStyles}
            className="z-50 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            <button
              type="button"
              onClick={() => {
                onDirectInput()
                onOpenChange(false)
              }}
              className="flex w-full items-center px-3 py-2 text-left text-base text-slate-500 hover:bg-slate-50"
            >
              직접입력
            </button>
            {eligibleMembers.map((member) => {
              const isSelected = selectedIds.includes(member.id)
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onToggle(member.id)}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-2 text-left text-base hover:bg-slate-50',
                    isSelected && 'bg-slate-100 font-medium'
                  )}
                >
                  <span>{member.name}</span>
                  {isSelected && <span className="text-slate-600">✓</span>}
                </button>
              )
            })}
          </div>
        </FloatingPortal>
      )}
    </div>
  )
}

interface DepartmentMultiSelectProps {
  departments: { id: number; name: string }[]
  selectedIds: number[]
  onToggle: (deptId: number) => void
  onRemove: (deptId: number) => void
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  dropdownRef: (el: HTMLDivElement | null) => void
  floatingRef: (el: HTMLDivElement | null) => void
}

function DepartmentMultiSelect({
  departments,
  selectedIds,
  onToggle,
  onRemove,
  isOpen,
  onOpenChange,
  dropdownRef,
  floatingRef,
}: DepartmentMultiSelectProps) {
  const selectedDepartments = departments.filter((d) =>
    selectedIds.includes(d.id)
  )

  const { refs, floatingStyles } = useFloating({
    open: isOpen,
    placement: 'bottom-start',
    middleware: [
      offset(4),
      flip({ padding: 20 }),
      size({
        apply({ availableHeight, rects, elements }) {
          elements.floating.style.maxHeight = `${availableHeight - 20}px`
          elements.floating.style.width = `${rects.reference.width}px`
        },
        padding: 20,
      }),
    ],
    whileElementsMounted: autoUpdate,
  })

  return (
    <div
      ref={(el) => {
        refs.setReference(el)
        dropdownRef(el)
      }}
      className="min-w-0 flex-1"
    >
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        className={cn(
          'flex h-11 w-full items-center gap-0.5 overflow-hidden rounded-xl border border-slate-200 bg-white px-3 text-left text-base transition-colors',
          isOpen && 'border-slate-400 ring-1 ring-slate-400'
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
          {selectedDepartments.length === 0 ? (
            <span className="text-slate-400">선택</span>
          ) : (
            selectedDepartments.map((dept) => (
              <span
                key={dept.id}
                className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-base text-slate-900"
              >
                {dept.name}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(dept.id)
                  }}
                  className="rounded-full p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="size-4" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen && (
        <FloatingPortal>
          <div
            ref={(el) => {
              refs.setFloating(el)
              floatingRef(el)
            }}
            style={floatingStyles}
            className="z-50 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            {departments.map((dept) => {
              const isSelected = selectedIds.includes(dept.id)
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => onToggle(dept.id)}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-2 text-left text-base hover:bg-slate-50',
                    isSelected && 'bg-slate-100 font-medium'
                  )}
                >
                  <span>{dept.name}</span>
                  {isSelected && <span className="text-slate-600">✓</span>}
                </button>
              )
            })}
          </div>
        </FloatingPortal>
      )}
    </div>
  )
}

interface ServiceModalProps {
  isOpen: boolean
  onClose: () => void
  date: Date
  services: ServiceWithDetails[]
}

export function ServiceModal({
  isOpen,
  onClose,
  date,
  services,
}: ServiceModalProps) {
  const [localMemo, setLocalMemo] = useState<Record<number, string>>({})
  const [localAssignments, setLocalAssignments] = useState<
    Record<number, Record<number, number[]>>
  >({})
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const dropdownRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const floatingRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [specialRoles, setSpecialRoles] = useState<
    Record<number, SpecialRoleAssignment[]>
  >({})
  const [directInputMode, setDirectInputMode] = useState<
    Record<number, Record<number, boolean>>
  >({})
  const [directInputValue, setDirectInputValue] = useState<
    Record<number, Record<number, string>>
  >({})
  const [specialDirectMode, setSpecialDirectMode] = useState<
    Record<string, boolean>
  >({})
  const [specialDirectValue, setSpecialDirectValue] = useState<
    Record<string, string>
  >({})
  const [isSaving, setIsSaving] = useState(false)
  const [focusTarget, setFocusTarget] = useState<string | null>(null)
  const directInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [assigneeMode, setAssigneeMode] = useState<
    Record<number, Record<number, AssigneeMode>>
  >({})
  const [selectedDepartments, setSelectedDepartments] = useState<
    Record<number, Record<number, number[]>>
  >({})

  const updateService = useUpdateService()
  const batchUpsertAssignments = useBatchUpsertAssignments()
  const deleteAssignment = useDeleteAssignment()
  const createMember = useCreateMember()

  const { data: roleTypes = [] } = useRoleTypes()
  const { data: members = [] } = useMembers()
  const { data: departments = [] } = useDepartments()

  useEffect(() => {
    if (focusTarget && directInputRefs.current[focusTarget]) {
      directInputRefs.current[focusTarget]?.focus()
      setFocusTarget(null)
    }
  }, [focusTarget])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (!openDropdown) return
      const dropdownEl = dropdownRefs.current[openDropdown]
      const floatingEl = floatingRefs.current[openDropdown]
      const target = e.target as Node
      const isInsideDropdown = dropdownEl?.contains(target)
      const isInsideFloating = floatingEl?.contains(target)
      if (!isInsideDropdown && !isInsideFloating) {
        setOpenDropdown(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [openDropdown])

  useEffect(() => {
    if (isOpen) {
      const memos: Record<number, string> = {}
      const assignments: Record<number, Record<number, number[]>> = {}
      const specials: Record<number, SpecialRoleAssignment[]> = {}
      const modes: Record<number, Record<number, AssigneeMode>> = {}
      const depts: Record<number, Record<number, number[]>> = {}

      for (const service of services) {
        memos[service.id] = service.memo ?? ''

        if (service.category === 'SPECIAL') {
          specials[service.id] = service.assignments.map((a) => ({
            id: crypto.randomUUID(),
            assignmentId: a.id,
            roleTypeId: a.role_type_id,
            memberId: a.member_id,
          }))
        } else {
          assignments[service.id] = {}
          modes[service.id] = {}
          depts[service.id] = {}

          for (const assignment of service.assignments) {
            if (
              assignment.assignee_type === 'DEPARTMENT' &&
              assignment.department_id
            ) {
              modes[service.id][assignment.role_type_id] = 'department'
              if (!depts[service.id][assignment.role_type_id]) {
                depts[service.id][assignment.role_type_id] = []
              }
              depts[service.id][assignment.role_type_id].push(
                assignment.department_id
              )
            } else if (assignment.member_id) {
              if (!assignments[service.id][assignment.role_type_id]) {
                assignments[service.id][assignment.role_type_id] = []
              }
              assignments[service.id][assignment.role_type_id].push(
                assignment.member_id
              )
            }
          }
        }
      }

      setLocalMemo(memos)
      setLocalAssignments(assignments)
      setSpecialRoles(specials)
      setAssigneeMode(modes)
      setSelectedDepartments(depts)
      setOpenDropdown(null)
    }
  }, [isOpen, services])

  function getServiceName(service: ServiceWithDetails): string {
    return service.title || service.service_type?.name || '예배'
  }

  function formatTime(time: string): string {
    return time.slice(0, 5)
  }

  function getRolesWithAssignees(service: ServiceWithDetails) {
    const roles = service.service_type?.roles ?? []
    const activeMembers = members.filter((m) => m.is_active)

    return roles
      .sort((a, b) => a.display_order - b.display_order)
      .map((role) => {
        const configuredMembers = (role.eligible_assignees ?? [])
          .filter(
            (ea: EligibleAssignee) => ea.assignee_type === 'MEMBER' && ea.member
          )
          .map((ea: EligibleAssignee) => ea.member!)

        const eligibleMembers =
          configuredMembers.length > 0 ? configuredMembers : activeMembers

        return {
          roleTypeId: role.role_type_id,
          roleName: role.role_type?.name ?? '',
          eligibleMembers,
        }
      })
  }

  function toggleMemberSelection(
    serviceId: number,
    roleTypeId: number,
    memberId: number
  ) {
    setLocalAssignments((prev) => {
      const currentMembers = prev[serviceId]?.[roleTypeId] ?? []
      const isSelected = currentMembers.includes(memberId)
      return {
        ...prev,
        [serviceId]: {
          ...prev[serviceId],
          [roleTypeId]: isSelected
            ? currentMembers.filter((id) => id !== memberId)
            : [...currentMembers, memberId],
        },
      }
    })
  }

  function removeMemberSelection(
    serviceId: number,
    roleTypeId: number,
    memberId: number
  ) {
    setLocalAssignments((prev) => {
      const currentMembers = prev[serviceId]?.[roleTypeId] ?? []
      return {
        ...prev,
        [serviceId]: {
          ...prev[serviceId],
          [roleTypeId]: currentMembers.filter((id) => id !== memberId),
        },
      }
    })
  }

  function openDirectInput(serviceId: number, roleTypeId: number) {
    setDirectInputMode((prev) => ({
      ...prev,
      [serviceId]: { ...prev[serviceId], [roleTypeId]: true },
    }))
    setOpenDropdown(null)
    setFocusTarget(`regular-${serviceId}-${roleTypeId}`)
  }

  function cancelDirectInput(serviceId: number, roleTypeId: number) {
    setDirectInputMode((prev) => ({
      ...prev,
      [serviceId]: { ...prev[serviceId], [roleTypeId]: false },
    }))
    setDirectInputValue((prev) => ({
      ...prev,
      [serviceId]: { ...prev[serviceId], [roleTypeId]: '' },
    }))
  }

  function cancelSpecialDirectInput(roleId: string) {
    setSpecialDirectMode((prev) => ({ ...prev, [roleId]: false }))
    setSpecialDirectValue((prev) => ({ ...prev, [roleId]: '' }))
  }

  function addSpecialRole(serviceId: number) {
    setSpecialRoles((prev) => ({
      ...prev,
      [serviceId]: [
        ...(prev[serviceId] ?? []),
        { id: crypto.randomUUID(), roleTypeId: null, memberId: null },
      ],
    }))
  }

  function removeSpecialRole(serviceId: number, roleId: string) {
    setSpecialRoles((prev) => ({
      ...prev,
      [serviceId]: prev[serviceId].map((r) =>
        r.id === roleId ? { ...r, isDeleted: true } : r
      ),
    }))
  }

  function updateSpecialRole(
    serviceId: number,
    roleId: string,
    field: 'roleTypeId' | 'memberId',
    value: number | null
  ) {
    setSpecialRoles((prev) => ({
      ...prev,
      [serviceId]: prev[serviceId].map((r) =>
        r.id === roleId ? { ...r, [field]: value } : r
      ),
    }))
  }

  async function handleSave() {
    setIsSaving(true)

    try {
      const directInputNames: {
        serviceId: number
        roleTypeId: number
        name: string
      }[] = []
      const specialDirectNames: {
        serviceId: number
        roleId: string
        name: string
      }[] = []

      for (const service of services) {
        if (service.category === 'SPECIAL') {
          const roles = specialRoles[service.id] ?? []
          for (const role of roles) {
            if (!role.isDeleted && specialDirectMode[role.id]) {
              const name = specialDirectValue[role.id]?.trim()
              if (name) {
                specialDirectNames.push({
                  serviceId: service.id,
                  roleId: role.id,
                  name,
                })
              }
            }
          }
        } else {
          const modes = directInputMode[service.id] ?? {}
          for (const [roleTypeIdStr, isDirectMode] of Object.entries(modes)) {
            if (isDirectMode) {
              const roleTypeId = Number(roleTypeIdStr)
              const name = directInputValue[service.id]?.[roleTypeId]?.trim()
              if (name) {
                directInputNames.push({
                  serviceId: service.id,
                  roleTypeId,
                  name,
                })
              }
            }
          }
        }
      }

      const allDirectNames = [
        ...directInputNames.map((d) => d.name),
        ...specialDirectNames.map((d) => d.name),
      ]

      for (const name of allDirectNames) {
        const existingMember = members.find(
          (m) => m.name.toLowerCase() === name.toLowerCase()
        )
        if (existingMember) {
          alert(`"${name}" 이름의 멤버가 이미 존재합니다.`)
          setIsSaving(false)
          return
        }
      }

      const createdMembers: Record<string, number> = {}
      for (const name of [...new Set(allDirectNames)]) {
        const newMember = await createMember.mutateAsync({
          name,
          is_active: true,
        })
        createdMembers[name.toLowerCase()] = newMember.id
      }

      for (const { serviceId, roleTypeId, name } of directInputNames) {
        const memberId = createdMembers[name.toLowerCase()]
        setLocalAssignments((prev) => {
          const current = prev[serviceId]?.[roleTypeId] ?? []
          return {
            ...prev,
            [serviceId]: {
              ...prev[serviceId],
              [roleTypeId]: [...current, memberId],
            },
          }
        })
      }

      for (const { serviceId, roleId, name } of specialDirectNames) {
        const memberId = createdMembers[name.toLowerCase()]
        updateSpecialRole(serviceId, roleId, 'memberId', memberId)
      }

      const assignmentsToUpsert: AssignmentWithMember[] = []
      const assignmentsToDelete: number[] = []
      const memoUpdates: { id: number; memo: string | null }[] = []

      for (const service of services) {
        const currentMemo = localMemo[service.id] ?? ''
        if (currentMemo !== (service.memo ?? '')) {
          memoUpdates.push({
            id: service.id,
            memo: currentMemo.trim() || null,
          })
        }

        if (service.category === 'SPECIAL') {
          const roles = specialRoles[service.id] ?? []
          for (const role of roles) {
            if (role.isDeleted && role.assignmentId) {
              assignmentsToDelete.push(role.assignmentId)
            } else if (!role.isDeleted && role.roleTypeId !== null) {
              let memberId = role.memberId
              if (specialDirectMode[role.id]) {
                const name = specialDirectValue[role.id]?.trim()
                if (name) {
                  memberId = createdMembers[name.toLowerCase()]
                }
              }
              if (memberId !== null) {
                const member = members.find((m) => m.id === memberId)
                assignmentsToUpsert.push({
                  service_id: service.id,
                  role_type_id: role.roleTypeId,
                  assignee_type: 'MEMBER',
                  member_id: memberId,
                  team_id: null,
                  department_id: null,
                  member: member ?? null,
                })
              }
            }
          }
        } else {
          const serviceAssignments = localAssignments[service.id] ?? {}
          const modes = directInputMode[service.id] ?? {}
          const serviceDepartments = selectedDepartments[service.id] ?? {}
          const serviceModes = assigneeMode[service.id] ?? {}

          const rolesWithAssignees = service.service_type?.roles ?? []
          for (const role of rolesWithAssignees) {
            const roleTypeId = role.role_type_id
            const existingAssignments = service.assignments.filter(
              (a) => a.role_type_id === roleTypeId
            )
            const currentMode = serviceModes[roleTypeId] ?? 'member'
            const showToggle = isDepartmentToggleRole(
              service.service_type_id,
              roleTypeId
            )

            if (showToggle && currentMode === 'department') {
              const selectedDeptIds = serviceDepartments[roleTypeId] ?? []

              for (const existing of existingAssignments) {
                assignmentsToDelete.push(existing.id)
              }

              for (const deptId of selectedDeptIds) {
                assignmentsToUpsert.push({
                  service_id: service.id,
                  role_type_id: roleTypeId,
                  assignee_type: 'DEPARTMENT',
                  member_id: null,
                  team_id: null,
                  department_id: deptId,
                  member: null,
                })
              }
            } else {
              const memberIds = serviceAssignments[roleTypeId] ?? []

              for (const existing of existingAssignments) {
                assignmentsToDelete.push(existing.id)
              }

              if (modes[roleTypeId]) {
                const name = directInputValue[service.id]?.[roleTypeId]?.trim()
                if (name) {
                  const newMemberId = createdMembers[name.toLowerCase()]
                  if (newMemberId) {
                    const member = members.find((m) => m.id === newMemberId)
                    assignmentsToUpsert.push({
                      service_id: service.id,
                      role_type_id: roleTypeId,
                      assignee_type: 'MEMBER',
                      member_id: newMemberId,
                      team_id: null,
                      department_id: null,
                      member: member ?? null,
                    })
                  }
                }
              }

              for (const memberId of memberIds) {
                const member = members.find((m) => m.id === memberId)
                assignmentsToUpsert.push({
                  service_id: service.id,
                  role_type_id: roleTypeId,
                  assignee_type: 'MEMBER',
                  member_id: memberId,
                  team_id: null,
                  department_id: null,
                  member: member ?? null,
                })
              }
            }
          }
        }
      }

      const promises: Promise<unknown>[] = []

      for (const { id, memo } of memoUpdates) {
        promises.push(updateService.mutateAsync({ id, data: { memo } }))
      }

      for (const id of assignmentsToDelete) {
        promises.push(deleteAssignment.mutateAsync(id))
      }

      if (assignmentsToUpsert.length > 0) {
        promises.push(batchUpsertAssignments.mutateAsync(assignmentsToUpsert))
      }

      await Promise.all(promises)
      onClose()
    } catch {
      toast.error('저장에 실패했어요')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${date.getMonth() + 1}월 ${date.getDate()}일 ${['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][date.getDay()]}`}
      actions={
        <>
          <Button
            variant="ghost"
            onClick={onClose}
            className="px-5 py-2.5"
            disabled={isSaving}
          >
            취소
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            className="px-5 py-2.5"
            disabled={isSaving}
          >
            {isSaving ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-4 animate-spin" />
                저장
              </span>
            ) : (
              '저장'
            )}
          </Button>
        </>
      }
    >
      {services.length === 0 ? (
        <p className="py-5 text-center text-slate-400">
          이 날짜에 예배가 없습니다.
        </p>
      ) : (
        <form className="divide-y divide-slate-200">
          {services.map((service) => {
            const isSpecial = service.category === 'SPECIAL'
            const rolesWithAssignees = getRolesWithAssignees(service)
            const currentSpecialRoles = (specialRoles[service.id] ?? []).filter(
              (r) => !r.isDeleted
            )

            return (
              <div key={service.id} className="py-4 first:pt-0 last:pb-0">
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-lg font-semibold text-slate-800">
                    {getServiceName(service)}
                  </span>
                  <span className="text-base text-slate-400">
                    {formatTime(service.service_time)}
                  </span>
                </div>

                <div className="mb-3 space-y-2">
                  {isSpecial ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-700">
                          섬김 역할
                        </span>
                        <button
                          type="button"
                          onClick={() => addSpecialRole(service.id)}
                          className="flex items-center gap-1 text-sm text-amber-600 hover:text-amber-700"
                        >
                          <Plus className="size-4" />
                          역할 추가
                        </button>
                      </div>

                      {currentSpecialRoles.length === 0 ? (
                        <p className="text-sm text-slate-400">
                          추가된 역할이 없습니다
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {currentSpecialRoles.map((role) => {
                            const isDirectMode =
                              specialDirectMode[role.id] ?? false

                            return (
                              <div
                                key={role.id}
                                className="flex items-center gap-2"
                              >
                                <SingleSelect
                                  className="w-[112px] shrink-0"
                                  options={roleTypes
                                    .filter((rt) => rt.is_active)
                                    .map((rt) => ({
                                      id: rt.id,
                                      name: rt.name,
                                    }))}
                                  value={role.roleTypeId}
                                  onChange={(value) =>
                                    updateSpecialRole(
                                      service.id,
                                      role.id,
                                      'roleTypeId',
                                      value
                                    )
                                  }
                                  placeholder="역할 선택"
                                  isOpen={
                                    openDropdown ===
                                    `special-role-${service.id}-${role.id}`
                                  }
                                  onOpenChange={(open) =>
                                    setOpenDropdown(
                                      open
                                        ? `special-role-${service.id}-${role.id}`
                                        : null
                                    )
                                  }
                                  dropdownRef={(el) => {
                                    dropdownRefs.current[
                                      `special-role-${service.id}-${role.id}`
                                    ] = el
                                  }}
                                  floatingRef={(el) => {
                                    floatingRefs.current[
                                      `special-role-${service.id}-${role.id}`
                                    ] = el
                                  }}
                                />
                                {isDirectMode ? (
                                  <>
                                    <Input
                                      ref={(el) => {
                                        directInputRefs.current[
                                          `special-${role.id}`
                                        ] = el
                                      }}
                                      className="min-w-0 flex-1 pr-3"
                                      placeholder="이름 입력"
                                      value={specialDirectValue[role.id] ?? ''}
                                      onChange={(e) =>
                                        setSpecialDirectValue((prev) => ({
                                          ...prev,
                                          [role.id]: e.target.value,
                                        }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        cancelSpecialDirectInput(role.id)
                                      }
                                      className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                    >
                                      <X className="size-4" />
                                    </button>
                                  </>
                                ) : (
                                  <SingleSelect
                                    options={members
                                      .filter((m) => m.is_active)
                                      .map((m) => ({ id: m.id, name: m.name }))}
                                    value={role.memberId}
                                    onChange={(value) =>
                                      updateSpecialRole(
                                        service.id,
                                        role.id,
                                        'memberId',
                                        value
                                      )
                                    }
                                    placeholder="담당자 선택"
                                    onDirectInput={() => {
                                      setSpecialDirectMode((prev) => ({
                                        ...prev,
                                        [role.id]: true,
                                      }))
                                      updateSpecialRole(
                                        service.id,
                                        role.id,
                                        'memberId',
                                        null
                                      )
                                      setFocusTarget(`special-${role.id}`)
                                    }}
                                    isOpen={
                                      openDropdown ===
                                      `special-member-${service.id}-${role.id}`
                                    }
                                    onOpenChange={(open) =>
                                      setOpenDropdown(
                                        open
                                          ? `special-member-${service.id}-${role.id}`
                                          : null
                                      )
                                    }
                                    dropdownRef={(el) => {
                                      dropdownRefs.current[
                                        `special-member-${service.id}-${role.id}`
                                      ] = el
                                    }}
                                    floatingRef={(el) => {
                                      floatingRefs.current[
                                        `special-member-${service.id}-${role.id}`
                                      ] = el
                                    }}
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeSpecialRole(service.id, role.id)
                                  }
                                  className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500"
                                >
                                  <Trash2 className="size-4" />
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </>
                  ) : rolesWithAssignees.length === 0 ? (
                    <p className="text-base text-slate-400">
                      설정된 역할이 없습니다
                    </p>
                  ) : (
                    rolesWithAssignees.map((role) => {
                      const isDirectMode =
                        directInputMode[service.id]?.[role.roleTypeId] ?? false
                      const showToggle = isDepartmentToggleRole(
                        service.service_type_id,
                        role.roleTypeId
                      )
                      const currentMode =
                        assigneeMode[service.id]?.[role.roleTypeId] ?? 'member'
                      const selectedDepts =
                        selectedDepartments[service.id]?.[role.roleTypeId] ?? []

                      return (
                        <div key={role.roleTypeId} className="space-y-2">
                          <div className="flex items-center gap-3">
                            <span className="w-20 shrink-0 text-base font-medium text-slate-600">
                              {role.roleName}
                            </span>
                            {showToggle ? (
                              <div className="flex min-w-0 flex-1 items-center gap-2">
                                <div className="flex shrink-0 rounded-lg border border-slate-200 bg-white">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAssigneeMode((prev) => ({
                                        ...prev,
                                        [service.id]: {
                                          ...prev[service.id],
                                          [role.roleTypeId]: 'department',
                                        },
                                      }))
                                    }
                                    className={`flex h-10 items-center gap-1 rounded-l-md px-3 text-sm transition-colors ${
                                      currentMode === 'department'
                                        ? 'bg-amber-500 text-white'
                                        : 'text-slate-500 hover:bg-slate-100'
                                    }`}
                                  >
                                    <Building2 className="size-3.5" />
                                    부서
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAssigneeMode((prev) => ({
                                        ...prev,
                                        [service.id]: {
                                          ...prev[service.id],
                                          [role.roleTypeId]: 'member',
                                        },
                                      }))
                                    }
                                    className={`flex h-10 items-center gap-1 rounded-r-md px-3 text-sm transition-colors ${
                                      currentMode === 'member'
                                        ? 'bg-amber-500 text-white'
                                        : 'text-slate-500 hover:bg-slate-100'
                                    }`}
                                  >
                                    <User className="size-3.5" />
                                    개인
                                  </button>
                                </div>
                                {currentMode === 'member' ? (
                                  <MultiSelect
                                    eligibleMembers={role.eligibleMembers}
                                    selectedIds={
                                      localAssignments[service.id]?.[
                                        role.roleTypeId
                                      ] ?? []
                                    }
                                    onToggle={(memberId) =>
                                      toggleMemberSelection(
                                        service.id,
                                        role.roleTypeId,
                                        memberId
                                      )
                                    }
                                    onRemove={(memberId) =>
                                      removeMemberSelection(
                                        service.id,
                                        role.roleTypeId,
                                        memberId
                                      )
                                    }
                                    onDirectInput={() =>
                                      openDirectInput(
                                        service.id,
                                        role.roleTypeId
                                      )
                                    }
                                    isOpen={
                                      openDropdown ===
                                      `${service.id}-${role.roleTypeId}`
                                    }
                                    onOpenChange={(open) =>
                                      setOpenDropdown(
                                        open
                                          ? `${service.id}-${role.roleTypeId}`
                                          : null
                                      )
                                    }
                                    dropdownRef={(el) => {
                                      dropdownRefs.current[
                                        `${service.id}-${role.roleTypeId}`
                                      ] = el
                                    }}
                                    floatingRef={(el) => {
                                      floatingRefs.current[
                                        `${service.id}-${role.roleTypeId}`
                                      ] = el
                                    }}
                                  />
                                ) : (
                                  <DepartmentMultiSelect
                                    departments={[...departments].sort(
                                      (a, b) =>
                                        (DEPARTMENT_ORDER[a.name] ?? 99) -
                                        (DEPARTMENT_ORDER[b.name] ?? 99)
                                    )}
                                    selectedIds={selectedDepts}
                                    onToggle={(deptId) => {
                                      const isSelected =
                                        selectedDepts.includes(deptId)
                                      setSelectedDepartments((prev) => ({
                                        ...prev,
                                        [service.id]: {
                                          ...prev[service.id],
                                          [role.roleTypeId]: isSelected
                                            ? selectedDepts.filter(
                                                (id) => id !== deptId
                                              )
                                            : [...selectedDepts, deptId],
                                        },
                                      }))
                                    }}
                                    onRemove={(deptId) => {
                                      setSelectedDepartments((prev) => ({
                                        ...prev,
                                        [service.id]: {
                                          ...prev[service.id],
                                          [role.roleTypeId]:
                                            selectedDepts.filter(
                                              (id) => id !== deptId
                                            ),
                                        },
                                      }))
                                    }}
                                    isOpen={
                                      openDropdown ===
                                      `dept-${service.id}-${role.roleTypeId}`
                                    }
                                    onOpenChange={(open) =>
                                      setOpenDropdown(
                                        open
                                          ? `dept-${service.id}-${role.roleTypeId}`
                                          : null
                                      )
                                    }
                                    dropdownRef={(el) => {
                                      dropdownRefs.current[
                                        `dept-${service.id}-${role.roleTypeId}`
                                      ] = el
                                    }}
                                    floatingRef={(el) => {
                                      floatingRefs.current[
                                        `dept-${service.id}-${role.roleTypeId}`
                                      ] = el
                                    }}
                                  />
                                )}
                              </div>
                            ) : isDirectMode ? (
                              <>
                                <Input
                                  ref={(el) => {
                                    directInputRefs.current[
                                      `regular-${service.id}-${role.roleTypeId}`
                                    ] = el
                                  }}
                                  className="min-w-0 flex-1 pr-3"
                                  placeholder="이름 입력"
                                  value={
                                    directInputValue[service.id]?.[
                                      role.roleTypeId
                                    ] ?? ''
                                  }
                                  onChange={(e) =>
                                    setDirectInputValue((prev) => ({
                                      ...prev,
                                      [service.id]: {
                                        ...prev[service.id],
                                        [role.roleTypeId]: e.target.value,
                                      },
                                    }))
                                  }
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    cancelDirectInput(
                                      service.id,
                                      role.roleTypeId
                                    )
                                  }
                                  className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                >
                                  <X className="size-4" />
                                </button>
                              </>
                            ) : (
                              <MultiSelect
                                eligibleMembers={role.eligibleMembers}
                                selectedIds={
                                  localAssignments[service.id]?.[
                                    role.roleTypeId
                                  ] ?? []
                                }
                                onToggle={(memberId) =>
                                  toggleMemberSelection(
                                    service.id,
                                    role.roleTypeId,
                                    memberId
                                  )
                                }
                                onRemove={(memberId) =>
                                  removeMemberSelection(
                                    service.id,
                                    role.roleTypeId,
                                    memberId
                                  )
                                }
                                onDirectInput={() =>
                                  openDirectInput(service.id, role.roleTypeId)
                                }
                                isOpen={
                                  openDropdown ===
                                  `${service.id}-${role.roleTypeId}`
                                }
                                onOpenChange={(open) =>
                                  setOpenDropdown(
                                    open
                                      ? `${service.id}-${role.roleTypeId}`
                                      : null
                                  )
                                }
                                dropdownRef={(el) => {
                                  dropdownRefs.current[
                                    `${service.id}-${role.roleTypeId}`
                                  ] = el
                                }}
                                floatingRef={(el) => {
                                  floatingRefs.current[
                                    `${service.id}-${role.roleTypeId}`
                                  ] = el
                                }}
                              />
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                <Textarea
                  rows={2}
                  className="resize-none"
                  placeholder="전달할 내용이 있다면 메모해 주세요"
                  value={localMemo[service.id] ?? ''}
                  onChange={(e) =>
                    setLocalMemo((prev) => ({
                      ...prev,
                      [service.id]: e.target.value,
                    }))
                  }
                />
              </div>
            )
          })}
        </form>
      )}
    </Modal>
  )
}
