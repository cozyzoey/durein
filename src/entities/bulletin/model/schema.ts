import { z } from 'zod'

import { DOC_VERSION } from './migrate'
import { PANEL_KEYS, type RichNode } from './types'

export const panelKeySchema = z.enum(PANEL_KEYS)

const id = z.string().min(1)
const text = z.string().default('')

export const coverBlockSchema = z.object({
  id,
  type: z.literal('cover'),
  denomination: text,
  churchName: text,
  dateLabel: text,
  issueLabel: text,
  motto: text,
  footer: text,
})

export const headerBlockSchema = z.object({
  id,
  type: z.literal('header'),
  title: text,
  time: text,
  lines: text,
})

export const orderRowSchema = z.object({
  id,
  stand: z.boolean().default(false),
  name: text,
  content: text,
  by: text,
})

export const orderBlockSchema = z.object({
  id,
  type: z.literal('order'),
  rows: z.array(orderRowSchema).default([]),
})

export const passageSchema = z.object({
  id,
  label: text,
  verses: text,
})

export const scriptureBlockSchema = z.object({
  id,
  type: z.literal('scripture'),
  passages: z.array(passageSchema).default([]),
})

export const richDocSchema: z.ZodType<RichNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.json()).optional(),
    marks: z
      .array(z.object({ type: z.string(), attrs: z.record(z.string(), z.json()).optional() }))
      .optional(),
    content: z.array(richDocSchema).optional(),
  }),
)

export const textBlockSchema = z.object({
  id,
  type: z.literal('text'),
  content: richDocSchema,
  boxed: z.boolean().default(false),
})

export const rosterRowSchema = z.object({
  id,
  role: text,
  d1: text,
  p1: text,
  d2: text,
  p2: text,
})

export const rosterBlockSchema = z.object({
  id,
  type: z.literal('roster'),
  label: text,
  boardId: z.enum(['serving', 'volunteer']).optional(),
  rows: z.array(rosterRowSchema).default([]),
})

export const newsItemSchema = z.object({ id, text })

export const newsBlockSchema = z.object({
  id,
  type: z.literal('news'),
  title: text,
  items: z.array(newsItemSchema).default([]),
})

export const scheduleRowSchema = z.object({
  id,
  name: text,
  time: text,
  place: text,
})

export const scheduleBlockSchema = z.object({
  id,
  type: z.literal('schedule'),
  title: text,
  rows: z.array(scheduleRowSchema).default([]),
})

export const blockSchema = z.discriminatedUnion('type', [
  coverBlockSchema,
  headerBlockSchema,
  orderBlockSchema,
  scriptureBlockSchema,
  textBlockSchema,
  rosterBlockSchema,
  newsBlockSchema,
  scheduleBlockSchema,
])

export const docSchema = z.object({
  version: z.literal(DOC_VERSION),
  panels: z.object({
    notice: z.array(blockSchema),
    cover: z.array(blockSchema),
    day: z.array(blockSchema),
    pm: z.array(blockSchema),
  }),
  scale: z
    .object({
      notice: z.number(),
      cover: z.number(),
      day: z.number(),
      pm: z.number(),
    })
    .default({ notice: 1, cover: 1, day: 1, pm: 1 }),
})
