function parseDate(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function firstSunday(year: number) {
  const jan1 = new Date(Date.UTC(year, 0, 1))
  const offset = (7 - jan1.getUTCDay()) % 7
  return new Date(Date.UTC(year, 0, 1 + offset))
}

export function issueFor(date: string) {
  const day = parseDate(date)
  const year = day.getUTCFullYear()
  const start = firstSunday(year)
  const week = Math.max(1, Math.floor((day.getTime() - start.getTime()) / 86400000 / 7) + 1)
  return `${year}-${String(week).padStart(2, '0')}`
}

export function koreanDateLabel(date: string) {
  const day = parseDate(date)
  return `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일`
}

export function longKoreanDate(date: string) {
  const day = parseDate(date)
  return `${day.getUTCFullYear()}년 ${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일`
}

export function issueDisplay(label: string) {
  const week = label.trim().match(/^\d{4}-(\d{1,2})$/)?.[1]
  return week ? `제 ${Number(week)}호` : label.trim()
}
