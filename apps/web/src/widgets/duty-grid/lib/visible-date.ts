declare module '@tanstack/react-router' {
  interface HistoryState {
    rosterDate?: string
  }
}

export function stickyWidth(scroller: HTMLElement) {
  const corner = scroller.querySelector<HTMLElement>('[data-sticky-col]')
  return corner && getComputedStyle(corner).left !== 'auto' ? corner.offsetWidth : 0
}

function dateHeads(scroller: HTMLElement) {
  return [...scroller.querySelectorAll<HTMLElement>('th[data-date]')]
}

export function readLeftDate(scroller: HTMLElement) {
  const edge = scroller.scrollLeft + stickyWidth(scroller)
  const heads = dateHeads(scroller)
  const head = heads.find((th) => th.offsetLeft + th.offsetWidth / 2 > edge) ?? heads.at(-1)
  return head?.dataset.date
}

export function scrollToDate(scroller: HTMLElement, date: string) {
  function distance(head: HTMLElement) {
    return Math.abs(Date.parse(head.dataset.date ?? '') - Date.parse(date))
  }
  const heads = dateHeads(scroller)
  if (heads.length === 0) return
  const nearest = heads.reduce((best, head) => (distance(head) < distance(best) ? head : best))
  scroller.scrollTo({ left: nearest.offsetLeft - stickyWidth(scroller), behavior: 'instant' })
}
