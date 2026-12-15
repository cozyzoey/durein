import { getViewer } from '@/entities/viewer/api/get-viewer'
import { AppShell } from '@/widgets/app-shell/ui/app-shell'

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const viewer = await getViewer()
  return <AppShell viewer={viewer}>{children}</AppShell>
}
