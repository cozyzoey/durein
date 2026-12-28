type RawDoc = Record<string, unknown>

function boxedToCss(doc: RawDoc): RawDoc {
  const panels = (doc.panels ?? {}) as Record<string, unknown>
  const css = Array.isArray(doc.css) ? [...(doc.css as unknown[])] : []
  const nextPanels = Object.fromEntries(
    Object.entries(panels).map(([key, blocks]) => [
      key,
      Array.isArray(blocks)
        ? blocks.map((block: unknown) => {
            if (!block || typeof block !== 'object' || !('boxed' in block)) return block
            const { boxed, ...rest } = block as RawDoc
            if (boxed === true && typeof rest.id === 'string') {
              css.push({
                target: rest.id,
                selector: '[data-part="text"]',
                props: { border: '0.1em solid var(--ink)', 'border-radius': '0.3em', padding: '0.8em 0.9em' },
              })
            }
            return rest
          })
        : blocks,
    ]),
  )
  return { ...doc, panels: nextPanels, ...(css.length ? { css } : {}) }
}

const MIGRATIONS: ((doc: RawDoc) => RawDoc)[] = [boxedToCss]

export const DOC_VERSION = MIGRATIONS.length + 1

export function migrateDoc(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  let doc = raw as RawDoc
  while (typeof doc.version === 'number' && doc.version >= 1 && doc.version < DOC_VERSION) {
    doc = { ...MIGRATIONS[doc.version - 1](doc), version: doc.version + 1 }
  }
  return doc
}
