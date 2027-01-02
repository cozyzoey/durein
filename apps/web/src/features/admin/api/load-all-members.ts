import type { Member } from '../model/member'

export const PAGE_SIZE = 1000

type Page = { data: Member[] | null; error: unknown }

export async function loadAllMembers(loadPage: (from: number, to: number) => PromiseLike<Page>) {
  const members: Member[] = []
  for (;;) {
    const { data, error } = await loadPage(members.length, members.length + PAGE_SIZE - 1)
    if (error || !data) return null
    members.push(...data)
    if (data.length < PAGE_SIZE) return members
  }
}
