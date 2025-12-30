import { useState } from 'react'

import { ChevronDown, ChevronRight } from 'lucide-react'

import { useMembers } from '@/features/member/api/use-members'
import { useTeams } from '@/features/team/api/use-teams'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'

interface MemberFilterProps {
  selectedMembers: string[]
  onSelectedMembersChange: (members: string[]) => void
}

export function MemberFilter({
  selectedMembers,
  onSelectedMembersChange,
}: MemberFilterProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: members = [] } = useMembers()
  const { data: teams = [] } = useTeams()

  function toggleMember(id: string) {
    if (selectedMembers.includes(id)) {
      onSelectedMembersChange(selectedMembers.filter((x) => x !== id))
    } else {
      onSelectedMembersChange([...selectedMembers, id])
    }
  }

  function clearAll() {
    onSelectedMembersChange([])
  }

  return (
    <div className="mx-4 mb-4 rounded-xl bg-white p-4 shadow-sm">
      <div
        className="flex cursor-pointer items-center gap-2"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? (
          <ChevronDown className="size-4" />
        ) : (
          <ChevronRight className="size-4" />
        )}
        <span className="text-sm font-medium text-slate-700">담당자 필터</span>
        {selectedMembers.length > 0 && (
          <Badge variant="primary">{selectedMembers.length}명 선택</Badge>
        )}
      </div>

      {expanded && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              선택한 담당자가 포함된 카드만 표시됩니다
            </span>
            {selectedMembers.length > 0 && (
              <Button variant="ghost" onClick={clearAll} className="px-2 py-1">
                초기화
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-all ${
                  selectedMembers.includes(`M-${m.id}`)
                    ? 'bg-orange-100 text-orange-700'
                    : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  className="hidden"
                  checked={selectedMembers.includes(`M-${m.id}`)}
                  onChange={() => toggleMember(`M-${m.id}`)}
                />
                {m.name}
              </label>
            ))}
          </div>

          {teams.length > 0 && (
            <div className="mt-3">
              <div className="mb-2 text-[11px] text-slate-400">팀</div>
              <div className="flex flex-wrap gap-2">
                {teams.map((t) => (
                  <label
                    key={t.id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-all ${
                      selectedMembers.includes(`T-${t.id}`)
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={selectedMembers.includes(`T-${t.id}`)}
                      onChange={() => toggleMember(`T-${t.id}`)}
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
