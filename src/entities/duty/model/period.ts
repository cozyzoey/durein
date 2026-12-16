import { seoulToday } from '@/shared/lib/dates'

export const PERIODS = ['q1', 'q2', 'q3', 'q4', 'h1', 'h2', 'y'] as const
export type Period = (typeof PERIODS)[number]

export const PERIOD_LABELS: Record<Period, string> = {
  q1: '1분기',
  q2: '2분기',
  q3: '3분기',
  q4: '4분기',
  h1: '상반기',
  h2: '하반기',
  y: '1년',
}

export function isPeriod(value: unknown): value is Period {
  return typeof value === 'string' && (PERIODS as readonly string[]).includes(value)
}

export function defaultPeriod(today = seoulToday()): { year: number; period: Period } {
  const [y, m] = today.split('-').map(Number)
  return { year: y, period: m <= 6 ? 'h1' : 'h2' }
}

export function periodRange(year: number, period: Period) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const lastDay = (month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()
  const span: Record<Period, [number, number]> = {
    q1: [1, 3],
    q2: [4, 6],
    q3: [7, 9],
    q4: [10, 12],
    h1: [1, 6],
    h2: [7, 12],
    y: [1, 12],
  }
  const [start, end] = span[period]
  return { from: `${year}-${pad(start)}-01`, to: `${year}-${pad(end)}-${pad(lastDay(end))}` }
}

export function periodKind(period: Period) {
  return period === 'y' ? 'y' : period.startsWith('h') ? 'h' : 'q'
}

export function periodFor(kind: 'q' | 'h' | 'y', today = seoulToday()): Period {
  const month = Number(today.split('-')[1])
  if (kind === 'y') return 'y'
  if (kind === 'h') return month <= 6 ? 'h1' : 'h2'
  return `q${Math.ceil(month / 3)}` as Period
}
