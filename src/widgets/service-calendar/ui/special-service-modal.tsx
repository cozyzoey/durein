import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

import { Loader2, Plus, Trash2, X } from 'lucide-react'

import { useCreateMember, useMembers } from '@/features/member/api/use-members'
import { useRoleTypes } from '@/features/role-type/api/use-role-types'
import { useCreateService } from '@/features/service/api/use-services'
import { useBatchUpsertAssignments } from '@/features/service-assignment/api/use-service-assignments'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Modal } from '@/shared/ui/modal'
import { Select } from '@/shared/ui/select'

interface RoleAssignment {
  id: string
  roleTypeId: number | null
  memberId: number | null
  directName?: string
}

interface SpecialServiceModalProps {
  isOpen: boolean
  onClose: () => void
}

export function SpecialServiceModal({
  isOpen,
  onClose,
}: SpecialServiceModalProps) {
  const [name, setName] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [time, setTime] = useState('10:00')
  const [roles, setRoles] = useState<RoleAssignment[]>([])
  const [directMode, setDirectMode] = useState<Record<string, boolean>>({})
  const [directValue, setDirectValue] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [focusRoleId, setFocusRoleId] = useState<string | null>(null)
  const directInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const createService = useCreateService()
  const batchUpsertAssignments = useBatchUpsertAssignments()
  const createMember = useCreateMember()
  const { data: roleTypes = [] } = useRoleTypes()
  const { data: members = [] } = useMembers()

  useEffect(() => {
    if (focusRoleId && directInputRefs.current[focusRoleId]) {
      directInputRefs.current[focusRoleId]?.focus()
      setFocusRoleId(null)
    }
  }, [focusRoleId])

  function resetForm() {
    setName('')
    setDate(new Date().toISOString().split('T')[0])
    setTime('10:00')
    setRoles([])
    setDirectMode({})
    setDirectValue({})
  }

  function addRole() {
    setRoles((prev) => [
      ...prev,
      { id: crypto.randomUUID(), roleTypeId: null, memberId: null },
    ])
  }

  function removeRole(id: string) {
    setRoles((prev) => prev.filter((r) => r.id !== id))
  }

  function updateRole(
    id: string,
    field: 'roleTypeId' | 'memberId',
    value: number | null
  ) {
    setRoles((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    )
  }

  function handleMemberChange(roleId: string, value: string) {
    if (value === '__direct__') {
      setDirectMode((prev) => ({ ...prev, [roleId]: true }))
      updateRole(roleId, 'memberId', null)
      setFocusRoleId(roleId)
    } else {
      setDirectMode((prev) => ({ ...prev, [roleId]: false }))
      setDirectValue((prev) => ({ ...prev, [roleId]: '' }))
      updateRole(roleId, 'memberId', value ? Number(value) : null)
    }
  }

  function cancelDirectMode(roleId: string) {
    setDirectMode((prev) => ({ ...prev, [roleId]: false }))
    setDirectValue((prev) => ({ ...prev, [roleId]: '' }))
  }

  async function handleSave() {
    if (!name.trim()) {
      toast.error('예배 이름을 입력해 주세요')
      return
    }

    setIsSaving(true)

    try {
      const directNames: { roleId: string; name: string }[] = []
      for (const role of roles) {
        if (directMode[role.id]) {
          const directName = directValue[role.id]?.trim()
          if (directName) {
            directNames.push({ roleId: role.id, name: directName })
          }
        }
      }

      for (const { name: directName } of directNames) {
        const existingMember = members.find(
          (m) => m.name.toLowerCase() === directName.toLowerCase()
        )
        if (existingMember) {
          alert(`"${directName}" 이름의 멤버가 이미 존재합니다.`)
          setIsSaving(false)
          return
        }
      }

      const createdMembers: Record<string, number> = {}
      for (const directName of [...new Set(directNames.map((d) => d.name))]) {
        const newMember = await createMember.mutateAsync({
          name: directName,
          is_active: true,
        })
        createdMembers[directName.toLowerCase()] = newMember.id
      }

      const finalRoles = roles.map((role) => {
        if (directMode[role.id]) {
          const directName = directValue[role.id]?.trim()
          if (directName) {
            return {
              ...role,
              memberId: createdMembers[directName.toLowerCase()],
            }
          }
        }
        return role
      })

      const service = await createService.mutateAsync({
        service_type_id: null,
        title: name.trim(),
        service_date: date,
        service_time: time + ':00',
        category: 'SPECIAL',
        memo: null,
        status: 'SCHEDULED',
      })

      const validRoles = finalRoles.filter(
        (r) => r.roleTypeId !== null && r.memberId !== null
      )
      if (validRoles.length > 0) {
        await batchUpsertAssignments.mutateAsync(
          validRoles.map((r) => {
            const member = members.find((m) => m.id === r.memberId)
            return {
              service_id: service.id,
              role_type_id: r.roleTypeId!,
              assignee_type: 'MEMBER' as const,
              member_id: r.memberId,
              team_id: null,
              department_id: null,
              member: member ?? null,
            }
          })
        )
      }

      resetForm()
      onClose()
    } catch {
      toast.error('특별예배 추가에 실패했어요')
    } finally {
      setIsSaving(false)
    }
  }

  function handleClose() {
    resetForm()
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="특별예배 추가"
      actions={
        <>
          <Button
            variant="ghost"
            onClick={handleClose}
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
                추가
              </span>
            ) : (
              '추가'
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            예배 이름
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 부활절예배, 성탄예배"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            날짜
          </label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            시간
          </label>
          <Input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700">
              섬김 역할
            </label>
            <button
              type="button"
              onClick={addRole}
              className="flex items-center gap-1 text-sm text-amber-600 hover:text-amber-700"
            >
              <Plus className="size-4" />
              역할 추가
            </button>
          </div>

          {roles.length === 0 ? (
            <p className="text-sm text-slate-400">추가된 역할이 없습니다</p>
          ) : (
            <div className="space-y-2">
              {roles.map((role) => {
                const isDirectMode = directMode[role.id] ?? false

                return (
                  <div key={role.id} className="flex items-center gap-2">
                    <Select
                      className="w-[112px] shrink-0 pr-8"
                      value={role.roleTypeId?.toString() ?? ''}
                      onChange={(e) =>
                        updateRole(
                          role.id,
                          'roleTypeId',
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                    >
                      <option value="">역할 선택</option>
                      {roleTypes
                        .filter((rt) => rt.is_active)
                        .map((rt) => (
                          <option key={rt.id} value={rt.id.toString()}>
                            {rt.name}
                          </option>
                        ))}
                    </Select>
                    {isDirectMode ? (
                      <>
                        <Input
                          ref={(el) => {
                            directInputRefs.current[role.id] = el
                          }}
                          className="min-w-0 flex-1 pr-3"
                          placeholder="이름 입력"
                          value={directValue[role.id] ?? ''}
                          onChange={(e) =>
                            setDirectValue((prev) => ({
                              ...prev,
                              [role.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() => cancelDirectMode(role.id)}
                          className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        >
                          <X className="size-4" />
                        </button>
                      </>
                    ) : (
                      <Select
                        className="min-w-0 flex-1 pr-8"
                        value={role.memberId?.toString() ?? ''}
                        onChange={(e) =>
                          handleMemberChange(role.id, e.target.value)
                        }
                      >
                        <option value="" disabled>
                          담당자 선택
                        </option>
                        <option value="__direct__">직접입력</option>
                        {members
                          .filter((m) => m.is_active)
                          .map((m) => (
                            <option key={m.id} value={m.id.toString()}>
                              {m.name}
                            </option>
                          ))}
                      </Select>
                    )}
                    <button
                      type="button"
                      onClick={() => removeRole(role.id)}
                      className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
