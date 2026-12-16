import { createFileRoute, Outlet } from '@tanstack/react-router'

import { useViewer } from '@/entities/viewer/model/use-viewer'
import { AppShell } from '@/widgets/app-shell/ui/app-shell'

export const Route = createFileRoute('/_app')({
  component: AppLayout,
})

function AppLayout() {
  const { viewer } = useViewer()
  return (
    <AppShell viewer={viewer}>
      <Outlet />
    </AppShell>
  )
}
