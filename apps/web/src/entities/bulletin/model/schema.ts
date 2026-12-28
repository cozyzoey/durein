import { z } from 'zod'

import { cssRuleSchema } from './custom-css'

import { DOC_VERSION } from './migrate'
import { PANEL_KEYS, type RichNode } from './types'

export const panelKeySchema = z.enum(PANEL_KEYS)

const id = z.string().min(1)
const text = z.string().default('')

export const frameSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
  align: z.enum(['top', 'bottom']).default('top'),
})

export const fontSchema = z.object({
  size: z.number().min(5).max(40).optional(),
  weight: z.union([z.literal(400), z.literal(500), z.literal(700)]).optional(),
  leading: z.number().min(0.7).max(2).optional(),
  after: z.number().min(-5).max(20).optional(),
})

export const marginsSchema = z.object({
  top: z.number().min(0).max(60),
  right: z.number().min(0).max(60),
  bottom: z.number().min(0).max(60),
  left: z.number().min(0).max(60),
})

const frame = frameSchema.optional()
const font = fontSchema.optional()

export const coverBlockSchema = z.object({
  id,
  type: z.literal('cover'),
  frame,
  font,
  layout: z.enum(['full', 'date']).default('full'),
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
  frame,
  font,
  title: text,
  time: text,
  lines: text,
  leader: z.string().optional(),
  speaker: z.string().optional(),
  speakerRole: z.string().optional(),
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
  frame,
  font,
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
  frame,
  font,
  passages: z.array(passageSchema).default([]),
})

export const richDocSchema: z.ZodType<RichNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.json()).optional(),
    marks: z.array(z.object({ type: z.string(), attrs: z.record(z.string(), z.json()).optional() })).optional(),
    content: z.array(richDocSchema).optional(),
  }),
)

export const textBlockSchema = z.object({
  id,
  type: z.literal('text'),
  frame,
  font,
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
  frame,
  font,
  label: text,
  boardId: z.enum(['serving', 'volunteer']).optional(),
  rows: z.array(rosterRowSchema).default([]),
})

export const newsItemSchema = z.object({ id, text })

export const newsBlockSchema = z.object({
  id,
  type: z.literal('news'),
  frame,
  font,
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
  frame,
  font,
  title: text,
  rows: z.array(scheduleRowSchema).default([]),
})

export const reservedBlockSchema = z.object({
  id,
  type: z.literal('reserved'),
  frame,
  font,
  label: text,
})

export const imageBlockSchema = z.object({
  id,
  type: z.literal('image'),
  frame,
  font,
  src: text,
  caption: text,
  align: z.enum(['left', 'center', 'right']).default('center'),
  fit: z.enum(['contain', 'cover']).default('contain'),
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
  reservedBlockSchema,
  imageBlockSchema,
])

export const docSchema = z.object({
  version: z.literal(DOC_VERSION),
  panels: z.object({
    notice: z.array(blockSchema),
    cover: z.array(blockSchema),
    day: z.array(blockSchema),
    pm: z.array(blockSchema),
  }),
  margins: marginsSchema.optional(),
  css: z.array(cssRuleSchema).max(300).optional(),
  scale: z
    .object({
      notice: z.number(),
      cover: z.number(),
      day: z.number(),
      pm: z.number(),
    })
    .default({ notice: 1, cover: 1, day: 1, pm: 1 }),
})
