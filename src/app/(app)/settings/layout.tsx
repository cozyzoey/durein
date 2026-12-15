import { redirect } from 'next/navigation'

import { getViewer } from '@/entities/viewer/api/get-viewer'

export default async function SettingsLayout({ children }: LayoutProps<'/settings'>) {
  const viewer = await getViewer()
  if (!viewer.isEditor) redirect('/me')
  return children
}
