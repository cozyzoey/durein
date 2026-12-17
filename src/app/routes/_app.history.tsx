import { createFileRoute, redirect } from '@tanstack/react-router'

import { isBoardId } from '@/entities/duty/model/types'

export const Route = createFileRoute('/_app/history')({
  beforeLoad: ({ search }) => {
    const board = (search as Record<string, unknown>).board
    throw redirect({ to: '/roster/$board/history', params: { board: isBoardId(board) ? board : 'serving' } })
  },
})
