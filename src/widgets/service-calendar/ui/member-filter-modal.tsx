import { useEffect, useState } from 'react'

import { RotateCcw } from 'lucide-react'

import { useMembers } from '@/features/member/api/use-members'
import { useTeams } from '@/features/team/api/use-teams'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Modal } from '@/shared/ui/modal'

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
  const { data: teams = [] } = useTeams()

  useEffect(() => {
    if (isOpen) {
      setLocalSelected(selectedMembers)
    }
  }, [isOpen, selectedMembers])

  function toggleMember(id: string) {
    if (localSelected.includes(id)) {
      setLocalSelected(localSelected.filter((x) => x !== id))
    } else {
      setLocalSelected([...localSelected, id])
    }
  }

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
            확인
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-base text-slate-500">
            선택한 담당자가 포함된 카드만 표시됩니다
          </span>
          {localSelected.length > 0 && (
            <Badge variant="primary">{localSelected.length}명 선택</Badge>
          )}
        </div>

        <div>
          <div className="mb-2 text-base font-medium text-slate-500">개인</div>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-base transition-all ${
                  localSelected.includes(`M-${m.id}`)
                    ? 'bg-orange-100 text-orange-700'
                    : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  className="hidden"
                  checked={localSelected.includes(`M-${m.id}`)}
                  onChange={() => toggleMember(`M-${m.id}`)}
                />
                {m.name}
              </label>
            ))}
          </div>
        </div>

        {teams.length > 0 && (
          <div>
            <div className="mb-2 text-base font-medium text-slate-500">팀</div>
            <div className="flex flex-wrap gap-2">
              {teams.map((t) => (
                <label
                  key={t.id}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-base transition-all ${
                    localSelected.includes(`T-${t.id}`)
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={localSelected.includes(`T-${t.id}`)}
                    onChange={() => toggleMember(`T-${t.id}`)}
                  />
                  {t.name}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
