export const TITLES = ['장로', '권사', '목사', '사모', '집사'] as const

export function isTitle(value: string) {
  return (TITLES as readonly string[]).includes(value)
}
