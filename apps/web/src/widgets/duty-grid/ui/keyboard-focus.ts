import type { FocusEvent } from 'react'

export const FOCUS_MARGIN = 'scroll-mb-28 scroll-ml-58 @max-xs:scroll-ml-2'

export function showWhenFocusedByKeyboard({ currentTarget }: FocusEvent<HTMLElement>) {
  if (currentTarget.matches(':focus-visible')) currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
