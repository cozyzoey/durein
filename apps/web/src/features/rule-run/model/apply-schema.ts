import { z } from 'zod'

import { isBoardId } from '@/entities/duty/model/types'
import { isIsoDate } from '@durein/platform/dates'

const isoDate = z.string().refine(isIsoDate)
const roleInfo = {
  name: z.string().trim().min(1).max(40),
  groupName: z.string().trim().max(40),
  scheduled: z.boolean(),
}

export const applySchema = z.object({
  boardId: z.string().refine(isBoardId),
  cells: z.array(z.object({ roleId: z.guid(), date: isoDate, value: z.string().max(200) })).max(200),
  candidates: z
    .array(
      z.object({
        action: z.enum(['add', 'remove']),
        roleId: z.guid(),
        ref: z.union([
          z.object({ person: z.guid() }),
          z.object({ unit: z.guid() }),
          z.object({ label: z.string().trim().min(1).max(30) }),
        ]),
      }),
    )
    .max(200),
  status: z.array(z.object({ date: isoDate, status: z.enum(['published', 'draft']) })).max(200),
  dates: z
    .array(z.object({ date: isoDate, label: z.string().max(40).nullable().optional(), skip: z.boolean().optional() }))
    .max(200),
  roles: z
    .array(
      z.union([
        z.object({ action: z.literal('add'), roleId: z.null(), ...roleInfo }),
        z.object({ action: z.literal('update'), roleId: z.guid(), ...roleInfo }),
      ]),
    )
    .max(50),
})
