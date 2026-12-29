export function toIsoDate(date: Date) {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseIsoDate(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function addDays(value: string, days: number) {
  const date = parseIsoDate(value)
  date.setUTCDate(date.getUTCDate() + days)
  return toIsoDate(date)
}

export function addMonths(value: string, months: number) {
  const date = parseIsoDate(value)
  date.setUTCMonth(date.getUTCMonth() + months)
  return toIsoDate(date)
}

export function seoulToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  return parts
}

export function weekday(value: string) {
  return parseIsoDate(value).getUTCDay()
}

export function sundayOnOrAfter(value: string) {
  return addDays(value, (7 - weekday(value)) % 7)
}

export function sundayOnOrBefore(value: string) {
  return addDays(value, -weekday(value))
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseIsoDate(value).getTime())
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

export function shortDate(value: string) {
  const date = parseIsoDate(value)
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`
}

export function shortDateWithDay(value: string) {
  return `${shortDate(value)}(${WEEKDAYS[weekday(value)]})`
}

export function sundaysBetween(from: string, to: string) {
  const out: string[] = []
  for (let day = sundayOnOrAfter(from); day <= to; day = addDays(day, 7)) out.push(day)
  return out
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatDay(value: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: '2-digit',
    month: 'numeric',
    day: 'numeric',
  }).format(new Date(value))
}
