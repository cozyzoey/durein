import { useState } from 'react'

import type { ServiceWithDetails } from '@/entities/service/model/types'
import { useMembers } from '@/features/member/api/use-members'
import { getDayColorType } from '@/shared/lib/day-color'
import { Button } from '@/shared/ui/button'
import { Modal, type ModalColorType } from '@/shared/ui/modal'
import { Select } from '@/shared/ui/select'
import { Textarea } from '@/shared/ui/textarea'

interface ServiceModalProps {
  isOpen: boolean
  onClose: () => void
  date: Date
  services: ServiceWithDetails[]
  onSave: () => void
}

export function ServiceModal({
  isOpen,
  onClose,
  date,
  services,
  onSave,
}: ServiceModalProps) {
  const { data: members = [] } = useMembers()
  const [localMemo, setLocalMemo] = useState<Record<number, string>>({})

  const headerColor: ModalColorType = getDayColorType(date)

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
        const assignment = service.assignments.find(
          (a) => a.role_type_id === role.role_type_id
        )
        return {
          roleTypeId: role.role_type_id,
          roleName: role.role_type?.name ?? '',
          memberId: assignment?.member_id ?? null,
        }
      })
  }

  function handleSave() {
    onSave()
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${date.getMonth() + 1}월 ${date.getDate()}일`}
      headerColor={headerColor}
      actions={
        <>
          <Button variant="edit" onClick={onClose} className="px-5 py-2.5">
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
        <div className="space-y-5">
          {services.map((service) => {
            const rolesWithAssignees = getRolesWithAssignees(service)
            return (
              <div
                key={service.id}
                className={`rounded-xl border p-4 ${service.category === 'SPECIAL' ? 'border-purple-200 bg-purple-50' : 'border-slate-200 bg-white'}`}
              >
                <div className="mb-3 flex items-center gap-2">
                  {service.category === 'SPECIAL' && (
                    <span className="rounded bg-purple-500 px-1.5 py-0.5 text-base text-white">
                      특별
                    </span>
                  )}
                  <span className="font-semibold text-slate-800">
                    {getServiceName(service)}
                  </span>
                  <span className="text-base text-slate-400">
                    ({formatTime(service.service_time)})
                  </span>
                </div>

                <div className="mb-3 space-y-2.5 rounded-lg bg-slate-50 p-3">
                  {rolesWithAssignees.length === 0 ? (
                    <p className="text-base text-slate-400">
                      설정된 역할이 없습니다
                    </p>
                  ) : (
                    rolesWithAssignees.map((role) => (
                      <div
                        key={role.roleTypeId}
                        className="flex items-center gap-3 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                      >
                        <span className="w-20 text-base font-medium text-slate-700">
                          {role.roleName}
                        </span>
                        <Select
                          className="flex-1"
                          defaultValue={role.memberId?.toString() ?? ''}
                        >
                          <option value="">선택</option>
                          {members.map((member) => (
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

                <div>
                  <label className="mb-1.5 block text-base font-medium text-slate-600">
                    메모
                  </label>
                  <Textarea
                    placeholder="예배 관련 메모를 입력하세요"
                    value={localMemo[service.id] ?? service.memo ?? ''}
                    onChange={(e) =>
                      setLocalMemo((prev) => ({
                        ...prev,
                        [service.id]: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
