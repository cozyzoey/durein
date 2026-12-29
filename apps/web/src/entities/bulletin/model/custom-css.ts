import { z } from 'zod'

export const cssRuleSchema = z.object({
  target: z.string().max(64),
  selector: z.string().max(200).default(''),
  props: z.record(z.string().max(60), z.string().max(300)),
})

export type CssRule = z.infer<typeof cssRuleSchema>

const TARGET = /^(all|[A-Za-z0-9_-]+)$/
const SELECTOR = /^[a-z0-9\s>+~:()[\]="'*._-]*$/i
const PROPERTY = /^-?[a-z][a-z-]*$/
const BAD_VALUE = /url\s*\(|image-set\s*\(|expression\s*\(|javascript:|@|[{};<>\\]|\/\*/i

export function cssRuleError(rule: CssRule): string | null {
  if (!TARGET.test(rule.target)) return '대상 블록 id가 올바르지 않아요.'
  const selector = rule.selector.trim()
  if (!SELECTOR.test(selector) || /url|@|,/i.test(selector)) return `선택자 "${selector}"는 쓸 수 없어요.`
  for (const [property, value] of Object.entries(rule.props)) {
    if (!PROPERTY.test(property)) return `속성 "${property}"는 쓸 수 없어요.`
    if (!value.trim() || BAD_VALUE.test(value)) return `${property}에 "${value}" 값은 쓸 수 없어요.`
  }
  return null
}

function scoped(base: string, selector: string) {
  const s = selector.trim()
  if (!s) return base
  if (s.startsWith(':')) return `${base}${s}`
  return `${base} ${s}`
}

export function customCssText(rules: CssRule[] | undefined, blockIds: string[], allScope: string) {
  if (!rules?.length) return ''
  const ids = new Set(blockIds)
  return rules
    .filter((rule) => (rule.target === 'all' || ids.has(rule.target)) && !cssRuleError(rule))
    .map((rule) => {
      const base = rule.target === 'all' ? allScope : `${allScope} [data-block="${rule.target}"]`
      const body = Object.entries(rule.props)
        .map(([property, value]) => `${property}: ${value.trim()};`)
        .join(' ')
      return body ? `${scoped(base, rule.selector)} { ${body} }` : ''
    })
    .filter(Boolean)
    .join('\n')
}

const TEXT_PART = '[data-part="text"]'

export function hasTextBorder(rules: CssRule[] | undefined, blockId: string) {
  return (rules ?? []).some((rule) => {
    const onText = rule.selector.trim() === TEXT_PART && (rule.target === blockId || rule.target === 'all')
    const onBlock = rule.selector.trim() === '' && rule.target === blockId
    if (!onText && !onBlock) return false
    const { border, 'border-style': style, 'border-width': width } = rule.props
    return [border, style, onText ? width : undefined].some(
      (value) => value && !/^(none|0[a-z]*)(\s|$)/.test(value.trim()),
    )
  })
}

export function setCssRule(
  rules: CssRule[] | undefined,
  target: string,
  selector: string,
  props: { property: string; value: string | null }[],
): CssRule[] {
  const list = rules ?? []
  const key = selector.trim()
  const current = list.find((r) => r.target === target && r.selector.trim() === key)
  const next: Record<string, string> = { ...current?.props }
  for (const { property, value } of props) {
    const name = property.trim().toLowerCase()
    if (value === null || !value.trim()) delete next[name]
    else next[name] = value.trim()
  }
  const others = list.filter((r) => r !== current)
  return Object.keys(next).length ? [...others, { target, selector: key, props: next }] : others
}

export function clearCssRules(rules: CssRule[] | undefined, target: string, selector: string | null): CssRule[] {
  return (rules ?? []).filter(
    (r) => !(r.target === target && (selector === null || r.selector.trim() === selector.trim())),
  )
}
