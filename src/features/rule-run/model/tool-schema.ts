import { z } from 'zod'

const UNSUPPORTED = new Set([
  '$schema',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'minLength',
  'maxLength',
  'pattern',
])

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !UNSUPPORTED.has(key))
        .map(([key, v]) => [key, strip(v)]),
    )
  }
  return value
}

export function toolInputSchema(schema: z.ZodType) {
  return strip(z.toJSONSchema(schema)) as { type: 'object'; [key: string]: unknown }
}
