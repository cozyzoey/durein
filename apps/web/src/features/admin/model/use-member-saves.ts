import { refreshViewer } from '@durein/platform/use-viewer'
import { useRowSaves } from '@/shared/lib/use-row-saves'

export function useMemberSaves(viewerId: string | null) {
  return useRowSaves({
    afterSave: async (id) => {
      if (id === viewerId) await refreshViewer()
    },
  })
}
