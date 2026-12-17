import { useRouter } from '@tanstack/react-router'

import { Switch } from '@/shared/ui/switch'

export function ModeToggle({ editing, href, label = '편집' }: { editing: boolean; href: string; label?: string }) {
  const router = useRouter()
  return (
    <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-base font-semibold md:h-12 md:text-[17px]">
      {label}
      <Switch checked={editing} onCheckedChange={() => void router.navigate({ href })} aria-label="편집 모드" />
    </label>
  )
}
