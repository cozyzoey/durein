import { useRouter } from '@tanstack/react-router'

export function useFormAction<T>(action: (opts: { data: FormData }) => Promise<T>) {
  const router = useRouter()
  return async function run(data: FormData) {
    const result = await action({ data })
    await router.invalidate()
    return result
  }
}
