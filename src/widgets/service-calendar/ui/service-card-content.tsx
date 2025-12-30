import { cn } from '@/shared/lib'

interface ServiceCardContentProps {
  serviceName: string
  serviceTime: string
  isSpecial: boolean
  roles: Array<{
    roleName: string
    assigneeName: string | null
  }>
  memo?: string
}

export function ServiceCardContent({
  serviceName,
  serviceTime,
  isSpecial,
  roles,
  memo,
}: ServiceCardContentProps) {
  return (
    <div
      className={cn(
        'border-t border-slate-100 px-4 py-3',
        isSpecial && 'bg-purple-50/50'
      )}
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-lg font-semibold text-slate-700">
        {isSpecial && (
          <span className="rounded bg-purple-500 px-1.5 py-0.5 text-base text-white">
            특별
          </span>
        )}
        <span>{serviceName}</span>
        <span className="text-base font-normal text-slate-400">
          ({serviceTime})
        </span>
      </div>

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

      {memo && (
        <div className="mt-1.5 rounded border-l-2 border-orange-500 bg-slate-50 px-2 py-1.5 text-base text-slate-500 italic">
          {memo}
        </div>
      )}
    </div>
  )
}
