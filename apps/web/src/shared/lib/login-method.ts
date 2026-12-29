export const LOGIN_METHODS = ['kakao', 'google', 'email'] as const
export type LoginMethod = (typeof LOGIN_METHODS)[number]

export const LAST_LOGIN_COOKIE = 'durein-last-login'

export function toLoginMethod(value: unknown) {
  return LOGIN_METHODS.find((method) => method === value)
}
