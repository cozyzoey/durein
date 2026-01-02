import { useEffect, useMemo, useState } from 'react'

import { RotateCcw } from 'lucide-react'

import { useDepartments } from '@/features/department/api/use-departments'
import { useMembers } from '@/features/member/api/use-members'
import { Button } from '@/shared/ui/button'
import { Modal } from '@/shared/ui/modal'
import { type ComboboxOption, MultiCombobox } from '@/shared/ui/multi-combobox'

const DEPARTMENT_ORDER: Record<string, number> = {
  가정선교부: 1,
  청년선교부: 2,
  중고등부: 3,
  초등부: 4,
  영유아부: 5,
}

interface MemberFilterModalProps {
  isOpen: boolean
  onClose: () => void
  selectedMembers: string[]
  onSelectedMembersChange: (members: string[]) => void
}

export function MemberFilterModal({
  isOpen,
  onClose,
  selectedMembers,
  onSelectedMembersChange,
}: MemberFilterModalProps) {
  const [localSelected, setLocalSelected] = useState<string[]>([])
  const { data: members = [] } = useMembers()
  const { data: departments = [] } = useDepartments()

  const options: ComboboxOption[] = useMemo(() => {
    const sortedDepartments = [...departments].sort(
      (a, b) =>
        (DEPARTMENT_ORDER[a.name] ?? 99) - (DEPARTMENT_ORDER[b.name] ?? 99)
    )

    const departmentOptions: ComboboxOption[] = sortedDepartments.map((d) => ({
      value: `D-${d.id}`,
      label: d.name,
      group: '부서',
    }))

    const memberOptions: ComboboxOption[] = members.map((m) => ({
      value: `M-${m.id}`,
      label: m.name,
      group: '개인',
    }))

    return [...departmentOptions, ...memberOptions]
  }, [departments, members])

  useEffect(() => {
    if (isOpen) {
      setLocalSelected(selectedMembers)
    }
  }, [isOpen, selectedMembers])

  function clearAll() {
    setLocalSelected([])
  }

  function handleCancel() {
    setLocalSelected(selectedMembers)
    onClose()
  }

  function handleConfirm() {
    onSelectedMembersChange(localSelected)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCancel}
      title="담당자 필터"
      actions={
        <>
          {localSelected.length > 0 && (
            <Button
              variant="ghost"
              onClick={clearAll}
              className="flex items-center gap-1"
            >
              <RotateCcw className="size-4" />
              초기화
            </Button>
          )}
          <Button variant="ghost" onClick={handleCancel}>
            취소
          </Button>
          <Button variant="primary" onClick={handleConfirm}>
            {localSelected.length > 0
              ? `${localSelected.length}개 적용`
              : '적용'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-base text-slate-500">
          선택한 담당자/부서가 포함된 예배만 표시됩니다
        </p>

        <MultiCombobox
          options={options}
          value={localSelected}
          onChange={setLocalSelected}
          placeholder="담당자 또는 부서 선택"
          searchPlaceholder="이름 검색 (초성 가능)"
        />
      </div>
    </Modal>
  )
}
