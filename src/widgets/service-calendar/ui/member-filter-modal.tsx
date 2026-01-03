import { useEffect, useMemo, useState } from 'react'

import { useMembers } from '@/features/member/api/use-members'
import { Button } from '@/shared/ui/button'
import { Combobox, type ComboboxOption } from '@/shared/ui/combobox'
import { Modal } from '@/shared/ui/modal'

interface MemberFilterModalProps {
  isOpen: boolean
  onClose: () => void
  selectedMember: number | null
  onSelectedMemberChange: (memberId: number | null) => void
}

export function MemberFilterModal({
  isOpen,
  onClose,
  selectedMember,
  onSelectedMemberChange,
}: MemberFilterModalProps) {
  const [localSelected, setLocalSelected] = useState<string | null>(null)
  const { data: members = [] } = useMembers()

  const options: ComboboxOption[] = useMemo(() => {
    return members.map((m) => ({
      value: String(m.id),
      label: m.name,
    }))
  }, [members])

  useEffect(() => {
    if (isOpen) {
      setLocalSelected(selectedMember ? String(selectedMember) : null)
    }
  }, [isOpen, selectedMember])

  function handleCancel() {
    setLocalSelected(selectedMember ? String(selectedMember) : null)
    onClose()
  }

  function handleConfirm() {
    onSelectedMemberChange(localSelected ? Number(localSelected) : null)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCancel}
      title="담당자 필터"
      actions={
        <>
          <Button variant="ghost" onClick={handleCancel}>
            취소
          </Button>
          <Button variant="primary" onClick={handleConfirm}>
            적용
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-base text-slate-500">
          선택한 담당자가 포함된 예배만 표시됩니다
        </p>

        <Combobox
          options={options}
          value={localSelected}
          onChange={setLocalSelected}
          placeholder="이름 검색 (초성 가능)"
        />
      </div>
    </Modal>
  )
}
