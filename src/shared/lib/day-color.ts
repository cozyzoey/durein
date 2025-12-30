import type { ModalColorType } from '@/shared/ui/modal'

export function getDayColorType(date: Date): ModalColorType {
  const dow = date.getDay()
  if (dow === 0) return 'sunday'
  if (dow === 5) return 'friday'
  return 'special'
}
