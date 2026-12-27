import { createServerFn } from '@tanstack/react-start'

import { readViewer } from './viewer.server'

export const getViewer = createServerFn().handler(() => readViewer())
