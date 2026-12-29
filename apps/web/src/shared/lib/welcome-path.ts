import type { LoginMethod } from './login-method'

export function welcomePath(next: string, method?: LoginMethod) {
  const params = new URLSearchParams({ next })
  if (method) params.set('method', method)
  return `/welcome?${params}`
}
