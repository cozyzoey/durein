import { redirect } from 'next/navigation'

export default async function ShortBulletin({ params }: PageProps<'/b/[date]'>) {
  const { date } = await params
  redirect(`/bulletins/${encodeURIComponent(date)}`)
}
