import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { Plus, Trash2 } from 'lucide-react'

import type {
  EligibleAssignee,
  ServiceWithDetails,
} from '@/entities/service/model/types'
import { useMembers } from '@/features/member/api/use-members'
import { useRoleTypes } from '@/features/role-type/api/use-role-types'
import { useUpdateService } from '@/features/service/api/use-services'
import {
  type AssignmentWithMember,
  useBatchUpsertAssignments,
  useDeleteAssignment,
} from '@/features/service-assignment/api/use-service-assignments'
import { Button } from '@/shared/ui/button'
import { Modal } from '@/shared/ui/modal'
import { Select } from '@/shared/ui/select'
import { Textarea } from '@/shared/ui/textarea'

interface SpecialRoleAssignment {
  id: string
  assignmentId?: number
  roleTypeId: number | null
  memberId: number | null
  isDeleted?: boolean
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
    Record<number, Record<number, number | null>>
  >({})
  const [specialRoles, setSpecialRoles] = useState<
    Record<number, SpecialRoleAssignment[]>
  >({})

  const updateService = useUpdateService()
  const batchUpsertAssignments = useBatchUpsertAssignments()
  const deleteAssignment = useDeleteAssignment()

  const { data: roleTypes = [] } = useRoleTypes()
  const { data: members = [] } = useMembers()

  useEffect(() => {
    if (isOpen) {
      const memos: Record<number, string> = {}
      const assignments: Record<number, Record<number, number | null>> = {}
      const specials: Record<number, SpecialRoleAssignment[]> = {}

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
          for (const assignment of service.assignments) {
            assignments[service.id][assignment.role_type_id] =
              assignment.member_id
          }
        }
      }

      setLocalMemo(memos)
      setLocalAssignments(assignments)
      setSpecialRoles(specials)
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
    return roles
      .sort((a, b) => a.display_order - b.display_order)
      .map((role) => {
        const eligibleMembers = (role.eligible_assignees ?? [])
          .filter(
            (ea: EligibleAssignee) => ea.assignee_type === 'MEMBER' && ea.member
          )
          .map((ea: EligibleAssignee) => ea.member!)
        return {
          roleTypeId: role.role_type_id,
          roleName: role.role_type?.name ?? '',
          eligibleMembers,
        }
      })
  }

  function handleAssignmentChange(
    serviceId: number,
    roleTypeId: number,
    memberId: number | null
  ) {
    setLocalAssignments((prev) => ({
      ...prev,
      [serviceId]: {
        ...prev[serviceId],
        [roleTypeId]: memberId,
      },
    }))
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

  function handleSave() {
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
          } else if (
            !role.isDeleted &&
            role.roleTypeId !== null &&
            role.memberId !== null
          ) {
            const member = members.find((m) => m.id === role.memberId)
            assignmentsToUpsert.push({
              service_id: service.id,
              role_type_id: role.roleTypeId,
              assignee_type: 'MEMBER',
              member_id: role.memberId,
              team_id: null,
              department_id: null,
              member: member ?? null,
            })
          }
        }
      } else {
        const serviceAssignments = localAssignments[service.id] ?? {}
        for (const [roleTypeIdStr, memberId] of Object.entries(
          serviceAssignments
        )) {
          const roleTypeId = Number(roleTypeIdStr)
          const existingAssignment = service.assignments.find(
            (a) => a.role_type_id === roleTypeId
          )

          if (existingAssignment?.member_id !== memberId) {
            if (memberId === null && existingAssignment) {
              assignmentsToDelete.push(existingAssignment.id)
            } else if (memberId !== null) {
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

    onClose()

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

    Promise.all(promises).catch(() => {
      toast.error('저장에 실패했어요')
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${date.getMonth() + 1}월 ${date.getDate()}일 ${['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][date.getDay()]}`}
      actions={
        <>
          <Button variant="ghost" onClick={onClose} className="px-5 py-2.5">
            취소
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            className="px-5 py-2.5"
          >
            저장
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
                  <span className="font-semibold text-slate-800">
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
                          {currentSpecialRoles.map((role) => (
                            <div
                              key={role.id}
                              className="flex items-center gap-2"
                            >
                              <Select
                                className="flex-1"
                                value={role.roleTypeId?.toString() ?? ''}
                                onChange={(e) =>
                                  updateSpecialRole(
                                    service.id,
                                    role.id,
                                    'roleTypeId',
                                    e.target.value
                                      ? Number(e.target.value)
                                      : null
                                  )
                                }
                              >
                                <option value="">역할 선택</option>
                                {roleTypes
                                  .filter((rt) => rt.is_active)
                                  .map((rt) => (
                                    <option
                                      key={rt.id}
                                      value={rt.id.toString()}
                                    >
                                      {rt.name}
                                    </option>
                                  ))}
                              </Select>
                              <Select
                                className="flex-1"
                                value={role.memberId?.toString() ?? ''}
                                onChange={(e) =>
                                  updateSpecialRole(
                                    service.id,
                                    role.id,
                                    'memberId',
                                    e.target.value
                                      ? Number(e.target.value)
                                      : null
                                  )
                                }
                              >
                                <option value="" disabled>
                                  담당자 선택
                                </option>
                                {members
                                  .filter((m) => m.is_active)
                                  .map((m) => (
                                    <option key={m.id} value={m.id.toString()}>
                                      {m.name}
                                    </option>
                                  ))}
                              </Select>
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
                          ))}
                        </div>
                      )}
                    </>
                  ) : rolesWithAssignees.length === 0 ? (
                    <p className="text-base text-slate-400">
                      설정된 역할이 없습니다
                    </p>
                  ) : (
                    rolesWithAssignees.map((role) => (
                      <div
                        key={role.roleTypeId}
                        className="flex items-center gap-3"
                      >
                        <span className="w-20 text-base font-medium text-slate-600">
                          {role.roleName}
                        </span>
                        <Select
                          className="flex-1"
                          value={
                            localAssignments[service.id]?.[
                              role.roleTypeId
                            ]?.toString() ?? ''
                          }
                          onChange={(e) =>
                            handleAssignmentChange(
                              service.id,
                              role.roleTypeId,
                              e.target.value ? Number(e.target.value) : null
                            )
                          }
                        >
                          <option value="">선택</option>
                          {role.eligibleMembers.map((member) => (
                            <option
                              key={member.id}
                              value={member.id.toString()}
                            >
                              {member.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    ))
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
