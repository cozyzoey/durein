import { Trash2 } from 'lucide-react'

import { cn } from '@/shared/lib'

interface ServiceCardContentProps {
  serviceName: string
  serviceTime: string
  roles: Array<{
    roleName: string
    assigneeName: string | null
  }>
  memo?: string
  onDelete?: () => void
}

export function ServiceCardContent({
  serviceName,
  serviceTime,
  roles,
  memo,
  onDelete,
}: ServiceCardContentProps) {
  return (
    <div className="border-t border-slate-100 px-4 py-3">
      <div className="mb-1.5 flex items-center gap-1.5 text-lg font-semibold text-slate-700">
        <span>{serviceName}</span>
        <span className="text-base font-normal text-slate-400">
          ({serviceTime})
        </span>
        {onDelete && (
          <button
            onClick={onDelete}
            aria-label="삭제"
            className="ml-auto rounded p-1 text-slate-400 transition-colors hover:text-red-500"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {memo && (
        <div className="mb-2 rounded bg-amber-50 px-2 py-1.5 text-base text-amber-700">
          {memo}
        </div>
      )}

      <div className="space-y-0.5 text-base text-slate-600">
        {roles.map((role, idx) => (
          <div key={idx}>
            <span className="inline-block w-20 text-slate-400">
              {role.roleName}
            </span>
            <span
              className={cn(
                'font-medium',
                role.assigneeName ? 'text-slate-700' : 'text-slate-300'
              )}
            >
              {role.assigneeName || '미정'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
