export type SwapWeek = { date: string; actual: string; value: string }

const SHOWN_WEEKS = 6

export function nearestWeeks(weeks: SwapWeek[], date: string) {
  const distance = (week: SwapWeek) => Math.abs(Date.parse(week.date) - Date.parse(date))
  return [...weeks]
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, SHOWN_WEEKS)
    .sort((a, b) => a.date.localeCompare(b.date))
}
